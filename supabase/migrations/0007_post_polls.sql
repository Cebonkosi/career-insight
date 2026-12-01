-- Career Insight — polls as a post category.
--
-- Approved contributors, tutors and admins can publish a post of type 'poll'
-- with 2–4 options; every signed-in user can vote once per poll and change
-- their vote. Polls are created only through create_poll_post() and votes are
-- cast only through vote_poll(), so option lists and vote counts can't be
-- written directly. Run via `supabase db push`.

-- =========================================================================
-- 1. 'poll' post type
-- =========================================================================

alter table public.posts drop constraint if exists posts_post_type_check;
alter table public.posts add constraint posts_post_type_check
  check (post_type in ('article', 'tip', 'story', 'announcement', 'question', 'poll'));

-- =========================================================================
-- 2. Options and votes
-- =========================================================================

create table if not exists public.post_poll_options (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  position smallint not null check (position between 0 and 3),
  label text not null check (char_length(btrim(label)) between 1 and 80),
  votes_count int not null default 0,
  unique (post_id, position)
);

create table if not exists public.post_poll_votes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  option_id uuid not null references public.post_poll_options(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists post_poll_votes_option_idx on public.post_poll_votes (option_id);

alter table public.post_poll_options enable row level security;
alter table public.post_poll_votes enable row level security;

-- Options are visible wherever their post is (the posts policy applies inside the subquery).
create policy "poll options follow their post" on public.post_poll_options
  for select to authenticated using (exists (select 1 from public.posts p where p.id = post_id));
-- Each person sees only their own vote; totals come from votes_count.
create policy "voters read their own votes" on public.post_poll_votes
  for select to authenticated using (user_id = auth.uid());
-- No insert/update/delete policies: writes go through the functions below.

-- =========================================================================
-- 3. A poll's post type is fixed
-- =========================================================================

-- A poll can't be recategorised into a plain post (its options would vanish),
-- and a plain post can't become a poll without options. Admins are exempt so
-- moderation can still recategorise.
create or replace function public.guard_poll_type()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.internal_write() or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.post_type = 'poll' then
      raise exception 'Polls are created with create_poll_post()';
    end if;
  elsif (old.post_type = 'poll') is distinct from (new.post_type = 'poll') then
    new.post_type := old.post_type;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_poll_type on public.posts;
create trigger guard_poll_type
  before insert or update on public.posts
  for each row execute function public.guard_poll_type();

-- =========================================================================
-- 4. Create a poll
-- =========================================================================

create or replace function public.create_poll_post(p_content text, p_options text[])
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.user_profiles%rowtype;
  labels text[];
  new_id uuid;
begin
  select * into me from public.user_profiles where user_id = auth.uid();
  if not found or not (me.role = 'admin' or (me.role = 'contributor' and me.verified)) then
    raise exception 'Only approved contributors and tutors can post polls';
  end if;

  select coalesce(array_agg(btrim(o) order by n), '{}') into labels
  from unnest(p_options) with ordinality as t(o, n)
  where btrim(o) <> '';
  if array_length(labels, 1) is null or array_length(labels, 1) not between 2 and 4 then
    raise exception 'A poll needs between 2 and 4 options';
  end if;

  -- The insert still runs guard_post_changes, which fills in the author details.
  perform set_config('app.internal_write', 'on', true);
  insert into public.posts (author_id, author_name, author_avatar, author_role, content, post_type, media_urls)
  values (auth.uid(), me.display_name, me.avatar_url, me.role, btrim(p_content), 'poll', '{}')
  returning id into new_id;
  perform set_config('app.internal_write', 'off', true);

  insert into public.post_poll_options (post_id, position, label)
  select new_id, (n - 1)::smallint, o from unnest(labels) with ordinality as t(o, n);

  return new_id;
end;
$$;

-- =========================================================================
-- 5. Vote (or change vote)
-- =========================================================================

create or replace function public.vote_poll(p_option_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target uuid;
  previous uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to vote';
  end if;

  select o.post_id into target
  from public.post_poll_options o
  join public.posts p on p.id = o.post_id
  where o.id = p_option_id and p.status = 'published' and p.post_type = 'poll';
  if target is null then
    raise exception 'This poll is no longer available';
  end if;

  select option_id into previous from public.post_poll_votes
  where post_id = target and user_id = auth.uid()
  for update;
  if previous = p_option_id then
    return;
  end if;

  insert into public.post_poll_votes (post_id, user_id, option_id)
  values (target, auth.uid(), p_option_id)
  on conflict (post_id, user_id) do update set option_id = excluded.option_id, created_at = now();

  update public.post_poll_options
  set votes_count = (select count(*) from public.post_poll_votes v where v.option_id = post_poll_options.id)
  where id in (p_option_id, previous);
end;
$$;

revoke all on function public.create_poll_post(text, text[]) from public, anon;
revoke all on function public.vote_poll(uuid) from public, anon;
grant execute on function public.create_poll_post(text, text[]) to authenticated;
grant execute on function public.vote_poll(uuid) to authenticated;
