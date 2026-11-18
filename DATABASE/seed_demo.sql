-- =====================================================================
--  Demo account with sample data (for testing the app locally)
--    email:    demo@erasmus-budget.test
--    password: Demo-LbvZNv2n1WRt
--  It is a TEST account: the .test domain never receives emails.
--  Delete it with:  delete from auth.users where email = 'demo@erasmus-budget.test';
-- =====================================================================
do $$
declare
  uid  uuid := gen_random_uuid();
  sid  uuid;
  vie  uuid;
  ber  uuid;
  kra  uuid;
  d    date;
begin
  delete from auth.users where email = 'demo@erasmus-budget.test';

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
          'demo@erasmus-budget.test', extensions.crypt('Demo-LbvZNv2n1WRt', extensions.gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}', '{"name":"Demo Student","home_currency":"EUR"}',
          now(), now(), '', '', '', '');

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text,
          jsonb_build_object('sub', uid::text, 'email', 'demo@erasmus-budget.test', 'email_verified', true),
          'email', now(), now(), now());

  -- (public.users row is created by the trigger)

  insert into public.stays (user_id, city, country, university, start_date, end_date, local_currency, total_limit, monthly_budget)
  values (uid, 'Prague', 'Czech Republic', 'Charles University', '2026-09-15', '2027-01-31', 'CZK', 85000, 18000)
  returning id into sid;

  insert into public.category_limits (stay_id, category, monthly_limit) values
    (sid, 'HOUSING', 9000), (sid, 'FOOD', 4500), (sid, 'LEISURE', 1500), (sid, 'TRANSPORT', 600);

  insert into public.trips (stay_id, name, destination, start_date, end_date, budget) values
    (sid, 'Weekend in Berlin', 'Berlin, Germany', '2026-10-16', '2026-10-18', 4000) returning id into ber;
  insert into public.trips (stay_id, name, destination, start_date, end_date, budget) values
    (sid, 'Vienna & Bratislava', 'Vienna, Austria', '2026-11-06', '2026-11-08', 3500) returning id into vie;
  insert into public.trips (stay_id, name, destination, start_date, end_date, budget) values
    (sid, 'Christmas market in Kraków', 'Kraków, Poland', '2026-12-11', '2026-12-13', 3000) returning id into kra;

  -- Incomes
  insert into public.transactions (stay_id, kind, amount, date, description, source) values
    (sid, 'INCOME', 42000, '2026-09-15', 'Erasmus grant (1st payment)', 'ERASMUS_GRANT'),
    (sid, 'INCOME', 5000,  '2026-10-01', 'Help from parents', 'FAMILY'),
    (sid, 'INCOME', 5000,  '2026-11-01', 'Help from parents', 'FAMILY');

  -- Rent + transport pass every month
  insert into public.transactions (stay_id, kind, amount, date, description, category, payment_method) values
    (sid, 'EXPENSE', 8500, '2026-10-01', 'Rent October',   'HOUSING',   'BANK_TRANSFER'),
    (sid, 'EXPENSE', 8500, '2026-11-01', 'Rent November',  'HOUSING',   'BANK_TRANSFER'),
    (sid, 'EXPENSE', 550,  '2026-10-02', 'Transport pass', 'TRANSPORT', 'CARD'),
    (sid, 'EXPENSE', 550,  '2026-11-02', 'Transport pass', 'TRANSPORT', 'CARD'),
    (sid, 'EXPENSE', 1200, '2026-11-04', 'Textbooks',      'UNIVERSITY','CARD');

  -- Groceries and meals, different every day (October and November up to the 18th)
  for d in select generate_series('2026-10-01'::date, '2026-11-18'::date, '1 day')::date loop
    if extract(dow from d) in (1, 4) then
      insert into public.transactions (stay_id, kind, amount, date, description, category, payment_method)
      values (sid, 'EXPENSE', 380 + (extract(day from d)::int * 7) % 160, d, 'Groceries at Billa', 'FOOD', 'CARD');
    end if;
    if extract(dow from d) in (5, 6) then
      insert into public.transactions (stay_id, kind, amount, date, description, category, payment_method)
      values (sid, 'EXPENSE', 250 + (extract(day from d)::int * 13) % 400, d, 'Dinner & drinks', 'LEISURE', 'CARD');
    end if;
    if (extract(day from d)::int % 3) = 0 then
      insert into public.transactions (stay_id, kind, amount, date, description, category, payment_method)
      values (sid, 'EXPENSE', 95 + (extract(day from d)::int * 11) % 90, d, 'Lunch at the canteen', 'FOOD', 'CASH');
    end if;
  end loop;

  -- Trip expenses
  insert into public.transactions (stay_id, trip_id, kind, amount, date, description, category, payment_method) values
    (sid, ber, 'EXPENSE', 1450, '2026-10-16', 'FlixBus Prague–Berlin', 'TRAVEL',  'CARD'),
    (sid, ber, 'EXPENSE', 1600, '2026-10-16', 'Hostel 2 nights',       'TRAVEL',  'CARD'),
    (sid, ber, 'EXPENSE', 1300, '2026-10-17', 'Museums & food',        'LEISURE', 'CARD'),
    (sid, vie, 'EXPENSE', 890,  '2026-11-06', 'Train to Vienna',       'TRAVEL',  'CARD'),
    (sid, vie, 'EXPENSE', 1350, '2026-11-06', 'Hostel',                'TRAVEL',  'CARD'),
    (sid, vie, 'EXPENSE', 620,  '2026-11-07', 'Schnitzel & Sachertorte','FOOD',   'CARD'),
    (sid, vie, 'EXPENSE', 410,  '2026-11-08', 'Day in Bratislava',     'LEISURE', 'CASH');
end $$;
