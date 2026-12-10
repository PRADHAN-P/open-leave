-- ============================================================================
-- TEST DATA — run in Supabase → SQL Editor AFTER setup.sql. Safe to re-run:
-- each run deletes the three test accounts below (and their leave) and rebuilds them.
--
--   admin@test.com   Password123!   admin    (approves the user's leave)
--   user@test.com    Password123!   employee
--   temp@test.com    TempPass123!   employee (made the way an admin's "temporary password" user is)
--
-- All emails are pre-confirmed, so you can log in straight away.
-- Leave for user@test.com: 2 pending, 2 approved (one is happening now), 1 declined.
-- Leave for temp@test.com: 1 pending.
-- TEST ONLY: known passwords. Never run this on production.
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- Same grants as setup.sql, so the app can read data even on an older setup (RLS still applies)
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated, service_role;

do $$
declare
  v_admin  uuid := 'aaaa0000-0000-4000-8000-000000000001';
  v_user   uuid := 'aaaa0000-0000-4000-8000-000000000002';
  v_temp   uuid := 'aaaa0000-0000-4000-8000-000000000003';
  v_annual uuid;
  v_sick   uuid;
  v_study  uuid;
  u        record;
begin
  select id into v_annual from public.leave_types where name = 'Annual Leave' limit 1;
  select id into v_sick   from public.leave_types where name = 'Sick Leave'   limit 1;
  select id into v_study  from public.leave_types where name = 'Study Leave'  limit 1;
  if v_annual is null or v_sick is null or v_study is null then
    raise exception 'Leave types Annual/Sick/Study Leave not found — run setup.sql first';
  end if;

  -- Clean slate: drop old test accounts (cascades to profiles, leave, balances, notifications)
  update public.leave_requests set approver_id = null
  where approver_id in (select id from auth.users
                        where lower(email) in ('admin@test.com', 'user@test.com', 'temp@test.com'));
  delete from auth.users where lower(email) in ('admin@test.com', 'user@test.com', 'temp@test.com');

  for u in
    select * from (values
      (v_admin, 'admin@test.com', 'Test Admin', 'Password123!'),
      (v_user,  'user@test.com',  'Test User',  'Password123!'),
      (v_temp,  'temp@test.com',  'Temp User',  'TempPass123!')
    ) as t(id, email, full_name, pw)
  loop
    -- Token columns must be '' (not null) or GoTrue fails at login
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      email_change_token_current, reauthentication_token
    ) values (
      '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt(u.pw, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}',
      jsonb_build_object('full_name', u.full_name, 'email_verified', true), now(), now(),
      '', '', '', '', '', ''
    );

    insert into auth.identities (user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (u.id, u.id::text, 'email',
            jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
            now(), now(), now());
  end loop;

  -- on_auth_user_created made the profiles as 'user'; promote the admin
  update public.profiles set role = 'admin' where id = v_admin;

  insert into public.user_approvers (user_id, approver_id)
  values (v_user, v_admin), (v_temp, v_admin);

  insert into public.leave_requests (user_id, leave_type_id, start_date, end_date, total_days, reason)
  values
    (v_user, v_annual, current_date + 14, current_date + 18, 5, 'Family trip — handover notes in the shared drive.'),
    (v_user, v_study,  current_date + 30, current_date + 30, 1, 'Certificate exam.'),
    (v_user, v_sick,   current_date - 1,  current_date + 1,  3, 'Flu — doctor''s certificate to follow.'),
    (v_user, v_annual, current_date - 40, current_date - 39, 2, 'Moving house.'),
    (v_user, v_annual, current_date + 45, current_date + 47, 3, 'Extra days off.'),
    (v_temp, v_annual, current_date + 21, current_date + 22, 2, 'Long weekend away.');

  -- Decide three (fires the real balance + notification triggers)
  update public.leave_requests
  set status = 'approved', approver_id = v_admin, approved_at = now(), approver_note = 'Get well soon.'
  where user_id = v_user and leave_type_id = v_sick;

  update public.leave_requests
  set status = 'approved', approver_id = v_admin, approved_at = now() - interval '30 days'
  where user_id = v_user and start_date = current_date - 40;

  update public.leave_requests
  set status = 'declined', approver_id = v_admin, approved_at = now(),
      approver_note = 'Short-staffed that week, can you pick other dates?'
  where user_id = v_user and start_date = current_date + 45;

  raise notice 'Test data ready: admin@test.com / user@test.com (Password123!), temp@test.com (TempPass123!)';
end $$;
