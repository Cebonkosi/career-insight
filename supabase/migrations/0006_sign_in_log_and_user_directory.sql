-- Career Insight — who signs in, and where they are from.
--
-- 1. login_events: one row per sign-in / app open (at most one per user every
--    30 minutes), written only through record_login().
-- 2. admin_user_directory: every profile with its sign-in email, last sign-in
--    and sign-in count, for the admin Users page.
-- 3. admin_login_log: each sign-in with the person's role, school, town,
--    province, grade and gender, for the admin Sign-ins page and audits.
--
-- Both views return rows only to admins. Run via `supabase db push`.

-- =========================================================================
-- 1. Sign-in events
-- =========================================================================

create table if not exists public.login_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text check (platform in ('ios', 'android', 'web', 'admin-web')),
  created_at timestamptz not null default now()
);
create index if not exists login_events_time_idx on public.login_events (created_at desc);
create index if not exists login_events_user_idx on public.login_events (user_id, created_at desc);

alter table public.login_events enable row level security;
create policy "admins read sign-in events" on public.login_events
  for select to authenticated using (public.is_admin());
-- No insert/update/delete policies: rows come only from record_login() and can't be altered.

create or replace function public.record_login(p_platform text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return;
  end if;
  -- An app open right after another one is the same visit.
  if exists (
    select 1 from public.login_events
    where user_id = auth.uid() and created_at > now() - interval '30 minutes'
  ) then
    return;
  end if;
  insert into public.login_events (user_id, platform)
  values (
    auth.uid(),
    case when p_platform in ('ios', 'android', 'web', 'admin-web') then p_platform end
  );
end;
$$;

revoke all on function public.record_login(text) from public, anon;
grant execute on function public.record_login(text) to authenticated;

-- =========================================================================
-- 2. Admin user directory
-- =========================================================================

create or replace view public.admin_user_directory as
  select
    p.*,
    u.email as sign_in_email,
    greatest(u.last_sign_in_at, l.last_login_at) as last_login_at,
    coalesce(l.login_count, 0) as login_count
  from public.user_profiles p
  join auth.users u on u.id = p.user_id
  left join lateral (
    select max(created_at) as last_login_at, count(*) as login_count
    from public.login_events e
    where e.user_id = p.user_id
  ) l on true
  where public.is_admin();

revoke all on public.admin_user_directory from anon, public;
grant select on public.admin_user_directory to authenticated;

-- =========================================================================
-- 3. Admin sign-in log
-- =========================================================================

create or replace view public.admin_login_log as
  select
    e.id,
    e.created_at,
    e.platform,
    e.user_id,
    p.display_name,
    case when p.role = 'contributor' and p.contributor_type = 'tutor' then 'tutor' else p.role end as role,
    p.organization_name,
    p.school,
    p.city,
    p.province,
    p.grade,
    p.child_grades,
    p.gender,
    u.email
  from public.login_events e
  join auth.users u on u.id = e.user_id
  left join public.user_profiles p on p.user_id = e.user_id
  where public.is_admin();

revoke all on public.admin_login_log from anon, public;
grant select on public.admin_login_log to authenticated;
