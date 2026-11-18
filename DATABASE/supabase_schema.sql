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

-- =====================================================================
--  Migration 2: trips (viajes) and monthly budget of the stay
-- =====================================================================

-- Budget for each month of the stay (dashboard calendar uses it)
alter table public.stays
    add column monthly_budget numeric(12,2) not null default 0 check (monthly_budget >= 0);

-- Trip: a journey during the stay (e.g. "Weekend in Prague") with its own budget
create table public.trips (
    id           uuid primary key default gen_random_uuid(),
    stay_id      uuid not null references public.stays(id) on delete cascade,
    name         text not null check (length(trim(name)) > 0),
    destination  text,
    start_date   date not null,
    end_date     date not null,
    budget       numeric(12,2) not null default 0 check (budget >= 0),
    created_at   timestamptz not null default now(),
    check (end_date >= start_date),
    unique (id, stay_id)
);
create index idx_trips_stay on public.trips(stay_id);

-- An expense can belong to a trip of the SAME stay.
-- Deleting the trip keeps its expenses (only trip_id becomes null).
alter table public.transactions add column trip_id uuid;
alter table public.transactions
    add constraint transactions_trip_fk foreign key (trip_id, stay_id)
    references public.trips(id, stay_id) on delete set null (trip_id);
create index idx_transactions_trip on public.transactions(trip_id);
create index idx_transactions_stay_date on public.transactions(stay_id, date);

alter table public.trips enable row level security;
create policy "trips: own stays" on public.trips for all to authenticated
    using (exists (select 1 from public.stays s
                   where s.id = stay_id and s.user_id = (select auth.uid())))
    with check (exists (select 1 from public.stays s
                        where s.id = stay_id and s.user_id = (select auth.uid())));

-- =====================================================================
--  Migration 3: currencies
-- =====================================================================

-- An expense can be entered in another currency (e.g. EUR on a trip to Vienna
-- while the stay is in CZK). "amount" is ALWAYS in the stay's local currency
-- (converted with the ECB rate of that day), so every total keeps working;
-- the original amount, currency and rate are kept for reference.
alter table public.transactions
    add column original_amount   numeric(12,2) check (original_amount > 0),
    add column original_currency char(3),
    add column exchange_rate     numeric(18,8) check (exchange_rate > 0),
    add constraint transactions_original_ck check (
        (original_currency is null and original_amount is null and exchange_rate is null)
     or (original_currency is not null and original_amount is not null and exchange_rate is not null));

-- Local currency of the trip's destination (null = same as the stay)
alter table public.trips add column currency char(3);

-- Currency shown in small under the amounts (null = none)
alter table public.users add column secondary_currency char(3);

-- =====================================================================
--  Migration 4: change the main (local) currency of a stay
--  Converts EVERYTHING of the stay in one transaction:
--    - each movement with the ECB rate of its own day (p_rates), keeping
--      what was really paid in original_amount / original_currency;
--      if it was paid in the new currency, that exact amount is used
--    - budgets, category limits and trip budgets with today's rate (p_rate)
--  security invoker: Row Level Security still applies (only your own stay).
-- =====================================================================
create or replace function public.change_stay_currency(
    p_stay_id  uuid,
    p_currency char(3),
    p_rate     numeric,            -- today's rate: 1 old currency = p_rate new currency
    p_rates    jsonb default '{}'  -- {"2026-11-06": 0.041068, ...} rate of each day
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
    old_currency char(3);
begin
    if p_rate is null or p_rate <= 0 then
        raise exception 'Invalid exchange rate';
    end if;

    select local_currency into old_currency from public.stays where id = p_stay_id for update;
    if not found then
        raise exception 'Stay not found';
    end if;
    if old_currency = p_currency then
        return;
    end if;

    update public.transactions t set
        amount = case
            when t.original_currency = p_currency then t.original_amount
            else greatest(round(t.amount * coalesce((p_rates ->> t.date::text)::numeric, p_rate), 2), 0.01)
        end,
        exchange_rate = case
            when t.original_currency = p_currency then null
            when t.original_currency is null then coalesce((p_rates ->> t.date::text)::numeric, p_rate)
            else t.exchange_rate * coalesce((p_rates ->> t.date::text)::numeric, p_rate)
        end,
        original_amount = case
            when t.original_currency = p_currency then null
            when t.original_currency is null then t.amount
            else t.original_amount
        end,
        original_currency = case
            when t.original_currency = p_currency then null
            when t.original_currency is null then old_currency
            else t.original_currency
        end
    where t.stay_id = p_stay_id;

    update public.stays set
        local_currency = p_currency,
        total_limit    = round(total_limit * p_rate, 2),
        monthly_budget = round(monthly_budget * p_rate, 2)
    where id = p_stay_id;

    update public.category_limits set
        monthly_limit = greatest(round(monthly_limit * p_rate, 2), 0.01)
    where stay_id = p_stay_id;

    update public.trips set
        budget   = round(budget * p_rate, 2),
        currency = case
            when currency = p_currency then null
            when currency is null then old_currency
            else currency
        end
    where stay_id = p_stay_id;
end;
$$;

revoke execute on function public.change_stay_currency(uuid, char, numeric, jsonb) from public, anon;
grant execute on function public.change_stay_currency(uuid, char, numeric, jsonb) to authenticated;
