-- Career Insight — following someone failed with
--   record "new" has no field "target_type"
-- notify_on_engagement() serves comments, likes and follows. Its likes branch
-- tested `tg_table_name = 'likes' and new.target_type = 'post'` in one
-- condition, and PL/pgSQL resolves new.target_type even for a follows row,
-- so every follow insert raised and was rolled back. Each table's fields are
-- now only read inside that table's own branch.

create or replace function public.notify_on_engagement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recipient uuid;
  actor text;
begin
  select display_name into actor from public.user_profiles where user_id = auth.uid();

  if tg_table_name = 'comments' then
    select author_id into recipient from public.posts where id = new.post_id;
    if recipient is not null and recipient <> new.author_id then
      insert into public.notifications (user_id, type, title, link, actor_name)
      values (recipient, 'comment', 'New comment on your post', '/post/' || new.post_id, actor);
    end if;
  elsif tg_table_name = 'likes' then
    if new.target_type = 'post' then
      select author_id into recipient from public.posts where id = new.target_id;
      if recipient is not null and recipient <> new.user_id then
        insert into public.notifications (user_id, type, title, link, actor_name)
        values (recipient, 'like', 'Someone liked your post', '/post/' || new.target_id, actor);
      end if;
    end if;
  elsif tg_table_name = 'follows' then
    insert into public.notifications (user_id, type, title, link, actor_name)
    values (new.following_id, 'follow', 'You have a new follower', '/profile/' || new.follower_id, actor);
  end if;
  return null;
end;
$$;
