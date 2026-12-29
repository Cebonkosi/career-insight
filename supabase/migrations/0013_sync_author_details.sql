-- Career Insight — keep names and photos on existing content up to date.
--
-- Posts, comments, live streams and polls store a copy of the author's name
-- and photo, taken when they are created (0004). Changing your photo or name
-- afterwards left the old copy in place, so a post made before the photo was
-- added showed initials forever. A profile change is now copied to everything
-- that person has already published, and existing rows are corrected once.

create or replace function public.sync_author_details()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  previous text := coalesce(current_setting('app.internal_write', true), 'off');
begin
  -- The guards on these tables otherwise keep the stored author details.
  perform set_config('app.internal_write', 'on', true);

  update public.posts set author_name = new.display_name, author_avatar = new.avatar_url
    where author_id = new.user_id
      and (author_name, author_avatar) is distinct from (new.display_name, new.avatar_url);
  update public.comments set author_name = new.display_name, author_avatar = new.avatar_url
    where author_id = new.user_id
      and (author_name, author_avatar) is distinct from (new.display_name, new.avatar_url);
  update public.live_streams set host_name = new.display_name, host_avatar = new.avatar_url
    where host_id = new.user_id
      and (host_name, host_avatar) is distinct from (new.display_name, new.avatar_url);
  update public.polls set author_name = new.display_name, author_avatar = new.avatar_url
    where author_id = new.user_id
      and (author_name, author_avatar) is distinct from (new.display_name, new.avatar_url);

  perform set_config('app.internal_write', previous, true);
  return null;
end;
$$;
revoke all on function public.sync_author_details() from public, anon, authenticated;

drop trigger if exists sync_author_details on public.user_profiles;
create trigger sync_author_details
  after update of display_name, avatar_url on public.user_profiles
  for each row
  when ((old.display_name, old.avatar_url) is distinct from (new.display_name, new.avatar_url))
  execute function public.sync_author_details();

-- One-off correction of rows that are already out of date.
do $$ begin
  perform set_config('app.internal_write', 'on', true);

  update public.posts t set author_name = p.display_name, author_avatar = p.avatar_url
    from public.user_profiles p
    where p.user_id = t.author_id
      and (t.author_name, t.author_avatar) is distinct from (p.display_name, p.avatar_url);
  update public.comments t set author_name = p.display_name, author_avatar = p.avatar_url
    from public.user_profiles p
    where p.user_id = t.author_id
      and (t.author_name, t.author_avatar) is distinct from (p.display_name, p.avatar_url);
  update public.live_streams t set host_name = p.display_name, host_avatar = p.avatar_url
    from public.user_profiles p
    where p.user_id = t.host_id
      and (t.host_name, t.host_avatar) is distinct from (p.display_name, p.avatar_url);
  update public.polls t set author_name = p.display_name, author_avatar = p.avatar_url
    from public.user_profiles p
    where p.user_id = t.author_id
      and (t.author_name, t.author_avatar) is distinct from (p.display_name, p.avatar_url);

  perform set_config('app.internal_write', 'off', true);
end $$;
