-- Career Insight — audit admin edits to other people's profiles.
--
-- The admin profile page lets admins correct any field on someone's profile
-- (name, school, grade, contact details, ...). Until now the audit log only
-- recorded role, approval and live-hosting changes on user_profiles. This
-- version records every field an admin changes on SOMEONE ELSE's profile.
-- An admin editing their own profile is still only logged for access fields.
-- Same function as 0004 otherwise.

create or replace function public.audit_admin_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
  row_new jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  row_old jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  changes jsonb := '{}'::jsonb;
  k text;
  label text;
  watched text[];
  only_updates boolean := false;
begin
  if public.internal_write() then
    return null;
  end if;
  -- Log actions taken by admins (and direct SQL/CLI changes, where there is no signed-in user).
  if actor is not null and not public.is_admin() then
    return null;
  end if;

  if tg_table_name = 'user_profiles' then
    only_updates := true;
    if actor is not null and coalesce(row_new ->> 'user_id', row_old ->> 'user_id') <> actor::text then
      watched := null; -- an admin editing someone else: every field
    else
      watched := array['role', 'verified', 'can_host_live', 'contributor_type'];
    end if;
  elsif tg_table_name = 'posts' then
    only_updates := true;
    watched := array['status', 'post_type'];
  end if;

  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(row_new) loop
      if k not in ('updated_at', 'followers_count', 'following_count', 'likes_count', 'comments_count', 'shares_count')
         and row_new -> k is distinct from row_old -> k
         and (watched is null or k = any(watched)) then
        changes := changes || jsonb_build_object(k, jsonb_build_object('from', row_old -> k, 'to', row_new -> k));
      end if;
    end loop;
    if changes = '{}'::jsonb then
      return null;
    end if;
  elsif only_updates then
    -- Inserts/deletes of profiles and posts by admins aren't the sensitive actions we track.
    return null;
  end if;

  label := coalesce(
    row_new ->> 'title', row_old ->> 'title',
    row_new ->> 'display_name', row_old ->> 'display_name',
    left(coalesce(row_new ->> 'content', row_old ->> 'content'), 80)
  );

  insert into public.admin_audit_log (actor_id, actor_name, action, target_table, target_id, target_label, details)
  values (
    actor,
    coalesce((select display_name from public.user_profiles where user_id = actor), 'Database (SQL)'),
    lower(tg_op),
    tg_table_name,
    coalesce((row_new ->> 'id')::uuid, (row_old ->> 'id')::uuid),
    label,
    case when tg_op = 'UPDATE' then changes else coalesce(row_new, row_old) end
  );
  return null;
end;
$$;
