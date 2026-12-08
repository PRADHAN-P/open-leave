-- ============================================================================
-- TEST DATA — leave requests so you can see the approvals flow
--
-- Run in Supabase → SQL Editor AFTER setup.sql.
-- Uses your two existing accounts:
--   employee: test@user.com            (makes the requests)
--   approver: the first admin profile  (you — approves / declines)
--
-- Creates 6 requests for the employee:
--   3 waiting for approval   → show up on Approvals → Waiting, and on Home
--   1 approved, happening now → shows in "Out today"
--   1 approved, last month    → history
--   1 declined with a note    → history
-- Approvals go through the real triggers, so balances and notifications
-- update exactly as they would in the app.
--
-- Safe to re-run (skips rows that already exist).
-- Remove everything with supabase/test-data-remove.sql.
-- ============================================================================

do $$
declare
  v_employee uuid;
  v_approver uuid;
  v_annual   uuid;
  v_sick     uuid;
  v_study    uuid;
begin
  select id into v_employee from public.profiles where email = 'test@user.com';
  select id into v_approver from public.profiles where role = 'admin' order by created_at limit 1;
  select id into v_annual from public.leave_types where name = 'Annual Leave' limit 1;
  select id into v_sick   from public.leave_types where name = 'Sick Leave'   limit 1;
  select id into v_study  from public.leave_types where name = 'Study Leave'  limit 1;

  if v_employee is null then raise exception 'No profile with email test@user.com — create that user first'; end if;
  if v_approver is null then raise exception 'No admin profile found — make yourself admin first'; end if;
  if v_annual is null or v_sick is null or v_study is null then
    raise exception 'Leave types Annual/Sick/Study Leave not found — run setup.sql first';
  end if;

  -- Fixed ids (prefix eeee…) so the removal script can find exactly these rows
  insert into public.leave_requests (id, user_id, leave_type_id, start_date, end_date, total_days, reason)
  values
    ('eeee0000-0000-4000-8000-000000000001', v_employee, v_annual, '2026-12-14', '2026-12-18', 5,
       'Family trip to Queensland before Christmas. Handover notes are in the shared drive.'),
    ('eeee0000-0000-4000-8000-000000000002', v_employee, v_study,  '2026-12-04', '2026-12-04', 1,
       'Final exam for my certificate course.'),
    ('eeee0000-0000-4000-8000-000000000003', v_employee, v_annual, '2027-01-11', '2027-01-15', 5,
       null),
    ('eeee0000-0000-4000-8000-000000000004', v_employee, v_sick,   '2026-11-30', '2026-12-01', 2,
       'Flu — doctor''s certificate to follow.'),
    ('eeee0000-0000-4000-8000-000000000005', v_employee, v_annual, '2026-11-10', '2026-11-11', 2,
       'Moving house.'),
    ('eeee0000-0000-4000-8000-000000000006', v_employee, v_annual, '2026-12-21', '2026-12-23', 3,
       'Extra days around Christmas.')
  on conflict (id) do nothing;

  -- Decide three of them (fires the balance + notification triggers)
  update public.leave_requests
  set status = 'approved', approver_id = v_approver, approved_at = now(), approver_note = 'Get well soon.'
  where id = 'eeee0000-0000-4000-8000-000000000004' and status = 'pending';

  update public.leave_requests
  set status = 'approved', approver_id = v_approver, approved_at = now() - interval '25 days'
  where id = 'eeee0000-0000-4000-8000-000000000005' and status = 'pending';

  update public.leave_requests
  set status = 'declined', approver_id = v_approver, approved_at = now(),
      approver_note = 'We''re short-staffed that week — could you take the first week of January instead?'
  where id = 'eeee0000-0000-4000-8000-000000000006' and status = 'pending';

  raise notice 'Test data ready: 3 waiting, 2 approved, 1 declined';
end $$;
