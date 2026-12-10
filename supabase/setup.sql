-- ============================================================================
-- OpenLeave — consolidated database setup
--
-- Run the whole file in Supabase → SQL Editor.
-- Single source of truth for the database (earlier scripts were merged in here).
--
-- Safe to re-run: tables use IF NOT EXISTS, functions use CREATE OR REPLACE,
-- policies/triggers are dropped and recreated, seed rows are only inserted
-- when missing. It never deletes your data.
-- ============================================================================

begin;

-- ============================================================================
-- 1. TABLES
-- ============================================================================

create table if not exists public.departments (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  created_at timestamptz default now()
);

create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text not null unique,
  full_name     text not null,
  avatar_url    text,
  role          text not null default 'user',
  department_id uuid references public.departments(id) on delete set null,
  manager_id    uuid references public.profiles(id) on delete set null,
  is_active     boolean default true,
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

-- Role check (re-created so older databases also accept 'viewer')
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('admin', 'approver', 'viewer', 'user'));

create table if not exists public.leave_types (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  days_allowed integer not null default 0,
  color        text not null default '#0569FF',
  is_active    boolean default true,
  created_at   timestamptz default now()
);

create table if not exists public.leave_balances (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  leave_type_id uuid not null references public.leave_types(id) on delete cascade,
  year          integer not null,  -- financial year it starts in: 2026 = 1 Jul 2026 – 30 Jun 2027
  total_days    decimal(5,1) not null default 0,
  used_days     decimal(5,1) not null default 0,
  unique (user_id, leave_type_id, year)
);

create table if not exists public.leave_requests (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  leave_type_id uuid not null references public.leave_types(id),
  start_date    date not null,
  end_date      date not null,
  total_days    decimal(5,1) not null,
  reason        text,
  status        text not null default 'pending'
                check (status in ('pending', 'approved', 'declined', 'cancelled')),
  approver_id   uuid references public.profiles(id),
  approver_note text,
  approved_at   timestamptz,
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

-- Set on leave booked by a company shutdown (e.g. Christmas), so it can be listed and undone together
alter table public.leave_requests add column if not exists shutdown_id uuid;

alter table public.leave_requests drop constraint if exists leave_requests_valid_dates;
alter table public.leave_requests
  add constraint leave_requests_valid_dates check (end_date >= start_date) not valid;

create table if not exists public.public_holidays (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  date        date not null unique,
  description text,
  created_at  timestamptz default now()
);

create table if not exists public.notifications (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles(id) on delete cascade,
  title            text not null,
  message          text not null,
  type             text not null,
  is_read          boolean default false,
  leave_request_id uuid references public.leave_requests(id) on delete set null,
  created_at       timestamptz default now()
);

-- A user can have several designated approvers
create table if not exists public.user_approvers (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  approver_id uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz default now(),
  primary key (user_id, approver_id)
);

-- Single-row SMTP configuration (admin only)
create table if not exists public.smtp_settings (
  id         uuid primary key default gen_random_uuid(),
  host       text not null default '',
  port       integer not null default 587,
  username   text not null default '',
  password   text not null default '',
  from_name  text not null default '',
  from_email text not null default '',
  encryption text not null default 'tls' check (encryption in ('none', 'ssl', 'tls')),
  is_active  boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indexes for the app's common lookups
create index if not exists idx_leave_requests_user     on public.leave_requests (user_id);
create index if not exists idx_leave_requests_status   on public.leave_requests (status);
create index if not exists idx_leave_requests_dates    on public.leave_requests (start_date, end_date);
create index if not exists idx_notifications_user_read on public.notifications (user_id, is_read);
create index if not exists idx_user_approvers_approver on public.user_approvers (approver_id);

-- ============================================================================
-- 2. HELPER FUNCTIONS
-- ============================================================================

-- Leave balances follow the Australian financial year (1 Jul – 30 Jun).
-- A financial year is stored as the year it starts: FY 2026–27 → 2026.
create or replace function public.financial_year(d date)
returns integer
language sql
immutable
as $$
  select (extract(year from d) - case when extract(month from d) < 7 then 1 else 0 end)::int;
$$;

-- Reads the caller's role while bypassing RLS (avoids policy recursion on profiles)
create or replace function public.get_auth_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.update_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 3. TRIGGERS
-- ============================================================================

-- 3a. Create a profile when an auth user is created.
--     Role always starts as 'user'; an admin promotes people afterwards.
--     (Trusting raw_user_meta_data->>'role' would let anyone sign up as admin.)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    'user'
  )
  on conflict (id) do nothing;
  return new;
exception when others then
  raise warning 'handle_new_user: could not create profile for % — %', new.email, sqlerrm;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3b. Give every new profile a balance for each active leave type (current financial year)
create or replace function public.initialize_leave_balances()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.leave_balances (user_id, leave_type_id, year, total_days, used_days)
  select new.id, lt.id, public.financial_year(current_date), lt.days_allowed, 0
  from public.leave_types lt
  where lt.is_active = true
  on conflict (user_id, leave_type_id, year) do nothing;
  return new;
exception when others then
  raise warning 'initialize_leave_balances: failed for user % — %', new.id, sqlerrm;
  return new;
end;
$$;

drop trigger if exists on_profile_created on public.profiles;
create trigger on_profile_created
  after insert on public.profiles
  for each row execute function public.initialize_leave_balances();

-- 3c. updated_at bookkeeping
drop trigger if exists update_profiles_updated_at on public.profiles;
create trigger update_profiles_updated_at
  before update on public.profiles
  for each row execute function public.update_updated_at();

drop trigger if exists update_leave_requests_updated_at on public.leave_requests;
create trigger update_leave_requests_updated_at
  before update on public.leave_requests
  for each row execute function public.update_updated_at();

drop trigger if exists update_smtp_settings_updated_at on public.smtp_settings;
create trigger update_smtp_settings_updated_at
  before update on public.smtp_settings
  for each row execute function public.update_updated_at();

-- 3d. SECURITY: non-admins may edit their own profile details,
--     but not their role, active flag, manager or department.
--     (auth.uid() is null for the service role / SQL editor, which stays unrestricted.)
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and coalesce(public.get_auth_role(), '') <> 'admin' then
    if new.role          is distinct from old.role
    or new.is_active     is distinct from old.is_active
    or new.manager_id    is distinct from old.manager_id
    or new.department_id is distinct from old.department_id
    or new.email         is distinct from old.email then
      raise exception 'Only an admin can change role, status, manager, department or email';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_profile_update on public.profiles;
create trigger guard_profile_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- 3e. SECURITY: employees can only submit 'pending' requests and can only
--     cancel their own; approving/declining needs the admin or approver role.
create or replace function public.guard_leave_request_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- 'app.shutdown_booking' is only set inside book/cancel_company_shutdown (not callable as SQL from the API)
  if auth.uid() is null or public.get_auth_role() in ('admin', 'approver')
     or current_setting('app.shutdown_booking', true) = 'on' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status <> 'pending' or new.approver_id is not null or new.approved_at is not null then
      raise exception 'New leave requests must be submitted as pending';
    end if;
    return new;
  end if;

  -- UPDATE by the request owner
  if new.status is distinct from old.status and new.status <> 'cancelled' then
    raise exception 'You can only cancel your own leave request';
  end if;
  if new.approver_id   is distinct from old.approver_id
  or new.approver_note is distinct from old.approver_note
  or new.approved_at   is distinct from old.approved_at
  or new.user_id       is distinct from old.user_id then
    raise exception 'Approval details can only be changed by an approver';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_leave_request_change on public.leave_requests;
create trigger guard_leave_request_change
  before insert or update on public.leave_requests
  for each row execute function public.guard_leave_request_change();

-- 3f. Notify the employee and adjust balances when a request's status changes
create or replace function public.handle_leave_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status is distinct from new.status and new.status in ('approved', 'declined') then
    insert into public.notifications (user_id, title, message, type, leave_request_id)
    values (
      new.user_id,
      case when new.status = 'approved' then 'Leave Request Approved' else 'Leave Request Declined' end,
      case
        when new.status = 'approved' then 'Your leave request has been approved.'
        else 'Your leave request has been declined.' ||
          case when coalesce(new.approver_note, '') <> '' then ' Note: ' || new.approver_note else '' end
      end,
      'leave_' || new.status,
      new.id
    );
  end if;

  -- Deduct when approved
  if new.status = 'approved' and old.status is distinct from 'approved' then
    insert into public.leave_balances (user_id, leave_type_id, year, total_days, used_days)
    values (new.user_id, new.leave_type_id, public.financial_year(new.start_date), 0, new.total_days)
    on conflict (user_id, leave_type_id, year)
    do update set used_days = public.leave_balances.used_days + new.total_days;
  end if;

  -- Give days back when an approved request is cancelled
  if new.status = 'cancelled' and old.status = 'approved' then
    update public.leave_balances
    set used_days = greatest(0, used_days - new.total_days)
    where user_id = new.user_id
      and leave_type_id = new.leave_type_id
      and year = public.financial_year(new.start_date);
  end if;

  return new;
exception when others then
  raise warning 'handle_leave_status_change: failed for request % — %', new.id, sqlerrm;
  return new;
end;
$$;

drop trigger if exists on_leave_status_change on public.leave_requests;
create trigger on_leave_status_change
  after update on public.leave_requests
  for each row execute function public.handle_leave_status_change();

-- 3g. Notify designated approvers (or the manager) and all admins about new requests
create or replace function public.notify_approver_on_new_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  applicant_name      text;
  fallback_manager_id uuid;
  approver_count      int;
begin
  -- Shutdown leave is pre-approved; don't ask anyone to approve it
  if current_setting('app.shutdown_booking', true) = 'on' then
    return new;
  end if;

  select full_name, manager_id into applicant_name, fallback_manager_id
  from public.profiles where id = new.user_id;

  select count(*) into approver_count from public.user_approvers where user_id = new.user_id;

  if approver_count > 0 then
    insert into public.notifications (user_id, title, message, type, leave_request_id)
    select ua.approver_id, 'New Leave Request',
           applicant_name || ' has submitted a leave request for your approval.',
           'leave_requested', new.id
    from public.user_approvers ua
    where ua.user_id = new.user_id and ua.approver_id <> new.user_id;
  elsif fallback_manager_id is not null then
    insert into public.notifications (user_id, title, message, type, leave_request_id)
    values (fallback_manager_id, 'New Leave Request',
            applicant_name || ' has submitted a leave request for your approval.',
            'leave_requested', new.id);
  end if;

  -- Admins always hear about it (without duplicating anyone notified above)
  insert into public.notifications (user_id, title, message, type, leave_request_id)
  select p.id, 'New Leave Request',
         applicant_name || ' has submitted a leave request.',
         'leave_requested', new.id
  from public.profiles p
  where p.role = 'admin'
    and p.id <> new.user_id
    and p.id is distinct from fallback_manager_id
    and not exists (
      select 1 from public.user_approvers ua
      where ua.user_id = new.user_id and ua.approver_id = p.id
    );

  return new;
exception when others then
  raise warning 'notify_approver_on_new_request: failed for request % — %', new.id, sqlerrm;
  return new;
end;
$$;

drop trigger if exists on_new_leave_request on public.leave_requests;
create trigger on_new_leave_request
  after insert on public.leave_requests
  for each row execute function public.notify_approver_on_new_request();

-- ============================================================================
-- 3h. WHO'S AWAY — what colleagues are allowed to see
--     Employees can't read other people's leave requests (reasons, notes and
--     leave type are private). This returns only name, photo and dates of
--     APPROVED leave, for signed-in users:
--       - admins / approvers: any range up to a quarter (to plan cover)
--       - everyone else:      today only — _from must be "today" (±1 day, since
--                             the DB runs on UTC but the app sends local dates)
--                             and the range is narrowed to that single day.
-- ============================================================================

-- Drop first: 'create or replace' can't change a function's body language safely
drop function if exists public.team_absences(date, date);
create function public.team_absences(_from date, _to date)
returns table (user_id uuid, full_name text, avatar_url text, start_date date, end_date date)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  is_manager boolean := coalesce(public.get_auth_role(), '') in ('admin', 'approver');
begin
  if auth.uid() is null then
    return;
  end if;

  if not is_manager then
    if _from not between current_date - 1 and current_date + 1 then
      return;                         -- employees can only look at today
    end if;
    _to := _from;
  end if;

  if _to - _from > 92 then
    return;                           -- a quarter at most; not a bulk export
  end if;

  return query
    select lr.user_id, p.full_name, p.avatar_url, lr.start_date, lr.end_date
    from public.leave_requests lr
    join public.profiles p on p.id = lr.user_id
    where lr.status = 'approved'
      and p.is_active is distinct from false
      and lr.start_date <= _to
      and lr.end_date   >= _from
    order by lr.start_date, p.full_name;
end;
$$;

revoke all on function public.team_absences(date, date) from public, anon;
grant execute on function public.team_absences(date, date) to authenticated;

-- ============================================================================
-- 3i. COMPANY SHUTDOWN (e.g. Christmas) — admins and accounts only.
--     Books approved leave for the chosen people, counting working days only
--     (weekends and public holidays are free), deducts their balances and
--     notifies them. People who already have leave in those dates are skipped.
--     A shutdown across 30 June is split so each financial year's balance is right.
-- ============================================================================
create or replace function public.book_company_shutdown(
  _name text, _leave_type_id uuid, _from date, _to date, _user_ids uuid[]
)
returns table (person_id uuid, person_name text, days numeric, skipped_reason text)
language plpgsql
security definer
set search_path = public
as $$
declare
  _shutdown uuid := gen_random_uuid();
  _working  int;
  _seg      record;
  _seg_days int;
  _person   record;
begin
  if coalesce(public.get_auth_role(), '') not in ('admin', 'viewer') then
    raise exception 'Only admins and accounts can book a company shutdown';
  end if;
  if coalesce(btrim(_name), '') = '' then raise exception 'Give the shutdown a name'; end if;
  if _from is null or _to is null or _to < _from then raise exception 'End date must be on or after the start date'; end if;
  if _to - _from > 31 then raise exception 'A shutdown can be at most a month long'; end if;
  if not exists (select 1 from public.leave_types where id = _leave_type_id) then raise exception 'Unknown leave type'; end if;

  select count(*) into _working
  from generate_series(_from, _to, interval '1 day') d
  where extract(isodow from d) < 6
    and not exists (select 1 from public.public_holidays h where h.date = d::date);
  if _working = 0 then raise exception 'Those dates are all weekends or public holidays — nothing to book'; end if;

  perform set_config('app.shutdown_booking', 'on', true);

  for _person in
    select p.id, p.full_name from public.profiles p
    where p.id = any(_user_ids) and p.is_active is distinct from false
    order by p.full_name
  loop
    person_id := _person.id;
    person_name := _person.full_name;

    if exists (
      select 1 from public.leave_requests lr
      where lr.user_id = _person.id and lr.status in ('pending', 'approved')
        and lr.start_date <= _to and lr.end_date >= _from
    ) then
      days := 0; skipped_reason := 'Already has leave in these dates';
      return next;
      continue;
    end if;

    for _seg in
      select greatest(_from, make_date(y, 7, 1)) as s, least(_to, make_date(y + 1, 6, 30)) as e
      from generate_series(public.financial_year(_from), public.financial_year(_to)) y
    loop
      select count(*) into _seg_days
      from generate_series(_seg.s, _seg.e, interval '1 day') d
      where extract(isodow from d) < 6
        and not exists (select 1 from public.public_holidays h where h.date = d::date);
      continue when _seg_days = 0;

      insert into public.leave_requests
        (user_id, leave_type_id, start_date, end_date, total_days, reason, status, approver_id, approved_at, shutdown_id)
      values
        (_person.id, _leave_type_id, _seg.s, _seg.e, _seg_days, btrim(_name), 'approved', auth.uid(), now(), _shutdown);

      insert into public.leave_balances (user_id, leave_type_id, year, total_days, used_days)
      values (_person.id, _leave_type_id, public.financial_year(_seg.s), 0, _seg_days)
      on conflict (user_id, leave_type_id, year)
      do update set used_days = public.leave_balances.used_days + excluded.used_days;
    end loop;

    insert into public.notifications (user_id, title, message, type)
    values (_person.id, btrim(_name),
            format('%s working day(s) of leave have been booked for you, %s to %s.',
                   _working, to_char(_from, 'FMDD Mon'), to_char(_to, 'FMDD Mon YYYY')),
            'leave_approved');

    days := _working; skipped_reason := null;
    return next;
  end loop;

  perform set_config('app.shutdown_booking', 'off', true);
end;
$$;

-- Undo a shutdown: cancels its leave; the status-change trigger gives the days back
create or replace function public.cancel_company_shutdown(_shutdown_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare _count integer;
begin
  if coalesce(public.get_auth_role(), '') not in ('admin', 'viewer') then
    raise exception 'Only admins and accounts can undo a company shutdown';
  end if;
  perform set_config('app.shutdown_booking', 'on', true);
  update public.leave_requests set status = 'cancelled'
  where shutdown_id = _shutdown_id and status = 'approved';
  get diagnostics _count = row_count;
  perform set_config('app.shutdown_booking', 'off', true);
  return _count;
end;
$$;

revoke all on function public.book_company_shutdown(text, uuid, date, date, uuid[]) from public, anon;
revoke all on function public.cancel_company_shutdown(uuid) from public, anon;
grant execute on function public.book_company_shutdown(text, uuid, date, date, uuid[]) to authenticated;
grant execute on function public.cancel_company_shutdown(uuid) to authenticated;

-- ============================================================================
-- 4. ROW LEVEL SECURITY
-- ============================================================================

alter table public.departments     enable row level security;
alter table public.profiles        enable row level security;
alter table public.leave_types     enable row level security;
alter table public.leave_balances  enable row level security;
alter table public.leave_requests  enable row level security;
alter table public.public_holidays enable row level security;
alter table public.notifications   enable row level security;
alter table public.user_approvers  enable row level security;
alter table public.smtp_settings   enable row level security;

-- Newer Supabase projects don't auto-grant table access to the API roles.
-- RLS above still decides which rows each user sees; anon (logged out) gets nothing.
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated, service_role;

-- Profiles
drop policy if exists "profiles_select_all"    on public.profiles;
drop policy if exists "profiles_update_own"    on public.profiles;
drop policy if exists "profiles_admin_all"     on public.profiles;
drop policy if exists "profiles_admin_insert"  on public.profiles;
drop policy if exists "profiles_admin_update"  on public.profiles;
drop policy if exists "profiles_admin_delete"  on public.profiles;
create policy "profiles_select_all"   on public.profiles for select to authenticated using (true);
create policy "profiles_update_own"   on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_admin_insert" on public.profiles for insert to authenticated
  with check (public.get_auth_role() = 'admin');
create policy "profiles_admin_update" on public.profiles for update to authenticated
  using (public.get_auth_role() = 'admin') with check (public.get_auth_role() = 'admin');
create policy "profiles_admin_delete" on public.profiles for delete to authenticated
  using (public.get_auth_role() = 'admin');

-- Departments
drop policy if exists "departments_select_all" on public.departments;
drop policy if exists "departments_admin_all"  on public.departments;
create policy "departments_select_all" on public.departments for select to authenticated using (true);
create policy "departments_admin_all"  on public.departments for all to authenticated
  using (public.get_auth_role() = 'admin') with check (public.get_auth_role() = 'admin');

-- Leave types
drop policy if exists "leave_types_select_all" on public.leave_types;
drop policy if exists "leave_types_admin_all"  on public.leave_types;
create policy "leave_types_select_all" on public.leave_types for select to authenticated using (true);
create policy "leave_types_admin_all"  on public.leave_types for all to authenticated
  using (public.get_auth_role() = 'admin') with check (public.get_auth_role() = 'admin');

-- Leave balances (viewers get read-only access for reports)
drop policy if exists "leave_balances_select_own" on public.leave_balances;
drop policy if exists "leave_balances_admin_all"  on public.leave_balances;
create policy "leave_balances_select_own" on public.leave_balances for select to authenticated
  using (user_id = auth.uid() or public.get_auth_role() in ('admin', 'approver', 'viewer'));
create policy "leave_balances_admin_all"  on public.leave_balances for all to authenticated
  using (public.get_auth_role() = 'admin') with check (public.get_auth_role() = 'admin');

-- Leave requests (field-level rules are enforced by guard_leave_request_change)
drop policy if exists "leave_requests_select"     on public.leave_requests;
drop policy if exists "leave_requests_insert_own" on public.leave_requests;
drop policy if exists "leave_requests_update_own" on public.leave_requests;
create policy "leave_requests_select" on public.leave_requests for select to authenticated
  using (
    user_id = auth.uid()
    or approver_id = auth.uid()
    or public.get_auth_role() in ('admin', 'approver', 'viewer')
  );
create policy "leave_requests_insert_own" on public.leave_requests for insert to authenticated
  with check (user_id = auth.uid());
create policy "leave_requests_update_own" on public.leave_requests for update to authenticated
  using (user_id = auth.uid() or public.get_auth_role() in ('admin', 'approver'))
  with check (user_id = auth.uid() or public.get_auth_role() in ('admin', 'approver'));

-- Public holidays (admins and accounts manage them)
drop policy if exists "public_holidays_select_all" on public.public_holidays;
drop policy if exists "public_holidays_admin_all"  on public.public_holidays;
create policy "public_holidays_select_all" on public.public_holidays for select to authenticated using (true);
create policy "public_holidays_admin_all"  on public.public_holidays for all to authenticated
  using (public.get_auth_role() in ('admin', 'viewer')) with check (public.get_auth_role() in ('admin', 'viewer'));

-- Notifications (each person only sees and updates their own)
drop policy if exists "notifications_own" on public.notifications;
create policy "notifications_own" on public.notifications for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Designated approvers
drop policy if exists "user_approvers_select"    on public.user_approvers;
drop policy if exists "user_approvers_admin_all" on public.user_approvers;
create policy "user_approvers_select"    on public.user_approvers for select to authenticated using (true);
create policy "user_approvers_admin_all" on public.user_approvers for all to authenticated
  using (public.get_auth_role() = 'admin') with check (public.get_auth_role() = 'admin');

-- SMTP settings (admin only — contains the mail password)
drop policy if exists "Admin only"          on public.smtp_settings;
drop policy if exists "smtp_settings_admin" on public.smtp_settings;
create policy "smtp_settings_admin" on public.smtp_settings for all to authenticated
  using (public.get_auth_role() = 'admin') with check (public.get_auth_role() = 'admin');

-- ============================================================================
-- 5. REALTIME (live notification badge in the app)
-- ============================================================================

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
     ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end;
$$;

-- ============================================================================
-- 6. DEFAULT DATA (only inserted when missing)
-- ============================================================================

insert into public.departments (name)
select v.name
from (values ('Engineering'), ('Marketing'), ('Sales'), ('HR'), ('Finance'), ('Operations')) as v(name)
where not exists (select 1 from public.departments d where lower(d.name) = lower(v.name));

insert into public.leave_types (name, days_allowed, color)
select v.name, v.days, v.color
from (values
  ('Annual Leave',    21, '#0569FF'),
  ('Sick Leave',      14, '#F59E0B'),
  ('Maternity Leave', 90, '#EC4899'),
  ('Paternity Leave', 14, '#6366F1'),
  ('Emergency Leave',  3, '#EF4444'),
  ('Study Leave',      5, '#10B981'),
  ('Unpaid Leave',    30, '#6B7280')
) as v(name, days, color)
where not exists (select 1 from public.leave_types lt where lower(lt.name) = lower(v.name));

-- Australian national public holidays 2026 (add state-specific days in the app)
insert into public.public_holidays (name, date) values
  ('New Year''s Day',          '2026-01-01'),
  ('Australia Day',            '2026-01-26'),
  ('Good Friday',              '2026-04-03'),
  ('Easter Monday',            '2026-04-06'),
  ('Anzac Day',                '2026-04-25'),
  ('Christmas Day',            '2026-12-25'),
  ('Boxing Day',               '2026-12-26'),
  ('Boxing Day (observed)',    '2026-12-28')
on conflict (date) do nothing;

-- Backfill balances for any existing users who are missing one
insert into public.leave_balances (user_id, leave_type_id, year, total_days, used_days)
select p.id, lt.id, public.financial_year(current_date), lt.days_allowed, 0
from public.profiles p
cross join public.leave_types lt
where lt.is_active = true
on conflict (user_id, leave_type_id, year) do nothing;

-- Create profiles for auth users that signed up before the trigger existed
insert into public.profiles (id, email, full_name, role)
select u.id, u.email, coalesce(u.raw_user_meta_data ->> 'full_name', split_part(u.email, '@', 1)), 'user'
from auth.users u
where u.email is not null
on conflict (id) do nothing;

commit;

-- Make the API see new/changed functions straight away (otherwise RPC calls can 404 until it refreshes)
notify pgrst, 'reload schema';

-- ============================================================================
-- AFTER RUNNING: make your first admin
--   1. Supabase → Authentication → Users → Add user (tick "Auto confirm")
--   2. Run (with your email):
--        update public.profiles set role = 'admin' where email = 'you@example.com';
-- ============================================================================
