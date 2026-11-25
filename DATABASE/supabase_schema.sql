-- =====================================================================
--  Erasmus Budget - Database of the web app (Supabase / PostgreSQL)
--  Same model as src/models.py:
--    Stay                       -> stays
--    Transaction/Expense/Income -> transactions (column "kind")
--  users: one row per account, created by a trigger when someone signs up.
--  Row Level Security: every user only sees and changes their own data.
-- =====================================================================

create table public.users (
    id     uuid primary key references auth.users(id) on delete cascade,
    name   text not null,
    email  text
);

create table public.stays (
    id          uuid primary key default gen_random_uuid(),
    user_id     uuid not null default auth.uid() references public.users(id) on delete cascade,
    city        text not null,
    start_date  date not null,
    end_date    date not null,
    budget      numeric(12,2) not null check (budget > 0),
    currency    char(3) not null default 'EUR',
    check (end_date >= start_date)
);

-- A trip during the stay (e.g. a weekend in Vienna) with its own currency
create table public.trips (
    id           uuid primary key default gen_random_uuid(),
    stay_id      uuid not null references public.stays(id) on delete cascade,
    destination  text not null,
    start_date   date not null,
    end_date     date not null,
    currency     char(3) not null,
    budget       numeric(12,2) not null check (budget > 0),   -- limit, in the currency of the trip
    check (end_date >= start_date)
);

create table public.transactions (
    id           uuid primary key default gen_random_uuid(),
    stay_id      uuid not null references public.stays(id) on delete cascade,
    -- expense of a trip: "amount" is in the currency of the trip
    trip_id      uuid references public.trips(id) on delete cascade,
    kind         text not null check (kind in ('EXPENSE', 'INCOME')),
    amount       numeric(12,2) not null check (amount > 0),
    date         date not null,
    description  text,
    category     text check (category in
                     ('HOUSING','FOOD','TRANSPORT','LEISURE','TRAVEL','UNIVERSITY','OTHER')),
    -- an expense needs a category, an income has none
    check ((kind = 'EXPENSE') = (category is not null)),
    -- a trip only has expenses
    check (trip_id is null or kind = 'EXPENSE')
);

-- ---------------------------------------------------------------------
-- When someone signs up, create their row in public.users
-- (the name comes from the sign up form)
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.users (id, name, email)
    values (new.id,
            coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), split_part(new.email, '@', 1)),
            new.email);
    return new;
end;
$$;

create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Row Level Security: only your own data
-- ---------------------------------------------------------------------
alter table public.users        enable row level security;
alter table public.stays        enable row level security;
alter table public.trips        enable row level security;
alter table public.transactions enable row level security;

create policy "users: own" on public.users for select to authenticated
    using ((select auth.uid()) = id);

create policy "stays: own" on public.stays for all to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);

create policy "trips: own stays" on public.trips for all to authenticated
    using (exists (select 1 from public.stays s
                   where s.id = stay_id and s.user_id = (select auth.uid())))
    with check (exists (select 1 from public.stays s
                        where s.id = stay_id and s.user_id = (select auth.uid())));

create policy "transactions: own stays" on public.transactions for all to authenticated
    using (exists (select 1 from public.stays s
                   where s.id = stay_id and s.user_id = (select auth.uid())))
    with check (exists (select 1 from public.stays s
                        where s.id = stay_id and s.user_id = (select auth.uid())));
