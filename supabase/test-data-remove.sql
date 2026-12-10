-- ============================================================================
-- Removes everything test-data.sql created: the three test accounts and,
-- via cascade, their profiles, leave requests, balances and notifications.
-- Run in Supabase → SQL Editor.
-- ============================================================================

begin;

update public.leave_requests set approver_id = null
where approver_id in (select id from auth.users
                      where lower(email) in ('admin@test.com', 'user@test.com', 'temp@test.com'));

delete from auth.users where lower(email) in ('admin@test.com', 'user@test.com', 'temp@test.com');

commit;
