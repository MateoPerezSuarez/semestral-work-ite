-- =====================================================================
--  Erasmus Budget - Database schema (Supabase / PostgreSQL)
--  Same model as schema.sql (SQLite), adapted to Supabase:
--    User              -> users  (1:1 with auth.users, filled by a trigger
--                                 when someone signs up and confirms by mail)
--    ErasmusStay       -> stays  (+ category_limits for the Map)
--    Transaction       -> transactions (Expense and Income, column "kind")
--
--  Row Level Security: every user can only see and change their own data.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Enums (same values as the Java enums)
-- ---------------------------------------------------------------------
create type public.category as enum
    ('HOUSING','FOOD','TRANSPORT','LEISURE','TRAVEL','UNIVERSITY','OTHER');
create type public.payment_method as enum
    ('CASH','CARD','BANK_TRANSFER','BIZUM');
create type public.income_source as enum
    ('ERASMUS_GRANT','NATIONAL_GRANT','FAMILY','JOB','OTHER');
create type public.transaction_kind as enum ('EXPENSE','INCOME');

-- ---------------------------------------------------------------------
-- User: name, email, homeCurrency
-- id is the same uuid as the Supabase Auth account
-- ---------------------------------------------------------------------
create table public.users (
    id             uuid primary key references auth.users(id) on delete cascade,
    name           text not null check (length(trim(name)) > 0),
    email          text unique,
    home_currency  char(3) not null default 'EUR',
    created_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- ErasmusStay: one user has many stays
-- total_limit = 0 means "no budget set", like in the Java class
-- ---------------------------------------------------------------------
create table public.stays (
    id              uuid primary key default gen_random_uuid(),
    user_id         uuid not null default auth.uid()
                    references public.users(id) on delete cascade,
    city            text not null,
    country         text,
    university      text,
    start_date      date not null,
    end_date        date not null,
    local_currency  char(3) not null,
    total_limit     numeric(12,2) not null default 0 check (total_limit >= 0),
    check (end_date >= start_date)
);

-- ---------------------------------------------------------------------
-- Map<Category, Double> monthlyLimits of ErasmusStay
-- ---------------------------------------------------------------------
create table public.category_limits (
    stay_id        uuid not null references public.stays(id) on delete cascade,
    category       public.category not null,
    monthly_limit  numeric(12,2) not null check (monthly_limit > 0),
    primary key (stay_id, category)
);

-- ---------------------------------------------------------------------
-- Transaction (abstract) + Expense + Income -> one table (column "kind")
-- ---------------------------------------------------------------------
create table public.transactions (
    id              uuid primary key default gen_random_uuid(),
    stay_id         uuid not null references public.stays(id) on delete cascade,
    kind            public.transaction_kind not null,
    amount          numeric(12,2) not null check (amount > 0),
    date            date not null,
    description     text,
    category        public.category,
    payment_method  public.payment_method,
    source          public.income_source,
    check (
        (kind = 'EXPENSE' and category is not null and source is null)
     or (kind = 'INCOME'  and source   is not null and category is null
                          and payment_method is null)
    )
);

create index idx_transactions_stay on public.transactions(stay_id);
create index idx_stays_user        on public.stays(user_id);

-- ---------------------------------------------------------------------
-- When someone signs up, create their row in public.users using the
-- name and home currency sent from the register form (user metadata)
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.users (id, name, email, home_currency)
    values (
        new.id,
        coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''),
                 split_part(new.email, '@', 1)),
        new.email,
        upper(coalesce(nullif(new.raw_user_meta_data->>'home_currency', ''), 'EUR'))
    );
    return new;
end;
$$;

create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Row Level Security: only your own data
-- ---------------------------------------------------------------------
alter table public.users           enable row level security;
alter table public.stays           enable row level security;
alter table public.category_limits enable row level security;
alter table public.transactions    enable row level security;

create policy "users: read own"   on public.users for select to authenticated
    using ((select auth.uid()) = id);
create policy "users: update own" on public.users for update to authenticated
    using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "stays: own" on public.stays for all to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);

create policy "category_limits: own stays" on public.category_limits for all to authenticated
    using (exists (select 1 from public.stays s
                   where s.id = stay_id and s.user_id = (select auth.uid())))
    with check (exists (select 1 from public.stays s
                        where s.id = stay_id and s.user_id = (select auth.uid())));

create policy "transactions: own stays" on public.transactions for all to authenticated
    using (exists (select 1 from public.stays s
                   where s.id = stay_id and s.user_id = (select auth.uid())))
    with check (exists (select 1 from public.stays s
                        where s.id = stay_id and s.user_id = (select auth.uid())));

-- trigger function must not be callable through the API
revoke execute on function public.handle_new_user() from public, anon, authenticated;
