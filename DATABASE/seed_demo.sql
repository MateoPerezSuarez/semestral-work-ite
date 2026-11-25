-- =====================================================================
--  Demo account with sample data (for trying the web app)
--    email:    demo@erasmus-budget.test
--    password: Demo-LbvZNv2n1WRt
--  It is a TEST account: the .test domain never receives emails.
--  Same data as examples/prague.json.
-- =====================================================================
do $$
declare
  uid uuid := gen_random_uuid();
  sid uuid;
  tid uuid;
begin
  delete from auth.users where email = 'demo@erasmus-budget.test';

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
          'demo@erasmus-budget.test', extensions.crypt('Demo-LbvZNv2n1WRt', extensions.gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}', '{"name":"Demo Student"}',
          now(), now(), '', '', '', '');

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text,
          jsonb_build_object('sub', uid::text, 'email', 'demo@erasmus-budget.test', 'email_verified', true),
          'email', now(), now(), now());

  -- (the public.users row is created by the trigger)

  insert into public.stays (user_id, city, start_date, end_date, budget, currency)
  values (uid, 'Prague', '2026-09-15', '2027-01-31', 85000, 'CZK')
  returning id into sid;

  insert into public.transactions (stay_id, kind, amount, date, description, category) values
    (sid, 'INCOME',  15000, '2026-09-15', 'Erasmus grant',     null),
    (sid, 'EXPENSE',  9000, '2026-09-15', 'Rent September',    'HOUSING'),
    (sid, 'EXPENSE',   650, '2026-09-18', 'Groceries',         'FOOD'),
    (sid, 'EXPENSE',   550, '2026-09-20', 'Transport pass',    'TRANSPORT'),
    (sid, 'EXPENSE',  9000, '2026-10-01', 'Rent October',      'HOUSING'),
    (sid, 'EXPENSE',  1200, '2026-10-10', 'Weekend in Vienna', 'TRAVEL'),
    (sid, 'INCOME',   5000, '2026-10-15', 'Help from parents', null);

  -- A trip in another currency: its expenses are in EUR and the app converts them to CZK
  insert into public.trips (stay_id, destination, start_date, end_date, currency, budget)
  values (sid, 'Vienna', '2026-11-06', '2026-11-08', 'EUR', 200)
  returning id into tid;

  insert into public.transactions (stay_id, trip_id, kind, amount, date, description, category) values
    (sid, tid, 'EXPENSE', 35, '2026-11-06', 'Train Prague-Vienna', 'TRANSPORT'),
    (sid, tid, 'EXPENSE', 60, '2026-11-06', 'Hostel (2 nights)',   'HOUSING'),
    (sid, tid, 'EXPENSE', 28, '2026-11-07', 'Schnitzel and coffee', 'FOOD');
end $$;
