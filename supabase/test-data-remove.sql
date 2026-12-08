-- ============================================================================
-- Removes everything created by test-data.sql (only the eeee… test rows),
-- and gives back any leave days those test approvals used.
-- Run in Supabase → SQL Editor.
-- ============================================================================

begin;

-- Cancelling approved requests fires the trigger that returns the days to the balance
update public.leave_requests
set status = 'cancelled'
where id::text like 'eeee0000-0000-4000-8000-%' and status = 'approved';

-- Notifications created for those requests (including the cancellations above)
delete from public.notifications
where leave_request_id in (
  select id from public.leave_requests where id::text like 'eeee0000-0000-4000-8000-%'
);

delete from public.leave_requests
where id::text like 'eeee0000-0000-4000-8000-%';

commit;
