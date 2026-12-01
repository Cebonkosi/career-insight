-- Career Insight — full poll management from the admin console.
--
-- Polls are posts of type 'poll' with rows in post_poll_options (0007). Their
-- options and vote counts can only be written through security-definer
-- functions, so the admin console gets its own admin-only functions here:
--   * admin_save_poll       — create a poll, or edit its question and options
--   * admin_set_poll_closed — close voting / reopen it
--   * admin_reset_poll_votes— clear every vote on a poll
--   * admin_poll_breakdown  — votes per option split by voter role
-- vote_poll() now refuses votes on closed polls. Each admin action is written
-- to the admin audit log.

-- =========================================================================
-- 1. Closing polls
-- =========================================================================

alter table public.posts add column if not exists poll_closed_at timestamptz;

create or replace function public.vote_poll(p_option_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target uuid;
  closed timestamptz;
  previous uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to vote';
  end if;

  select o.post_id, p.poll_closed_at into target, closed
  from public.post_poll_options o
  join public.posts p on p.id = o.post_id
  where o.id = p_option_id and p.status = 'published' and p.post_type = 'poll';
  if target is null then
    raise exception 'This poll is no longer available';
  end if;
  if closed is not null then
    raise exception 'This poll has closed';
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

-- Reordering options swaps positions, so the uniqueness check runs at commit.
alter table public.post_poll_options drop constraint if exists post_poll_options_post_id_position_key;
alter table public.post_poll_options
  add constraint post_poll_options_post_id_position_key unique (post_id, position) deferrable initially immediate;

-- =========================================================================
-- 2. Audit helper
-- =========================================================================

create or replace function public.log_poll_admin_action(p_post_id uuid, p_action text, p_details jsonb)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.admin_audit_log (actor_id, actor_name, action, target_table, target_id, target_label, details)
  select auth.uid(),
         coalesce((select display_name from public.user_profiles where user_id = auth.uid()), 'Database (SQL)'),
         p_action,
         'polls',
         p_post_id,
         (select left(content, 80) from public.posts where id = p_post_id),
         coalesce(p_details, '{}'::jsonb);
$$;
revoke all on function public.log_poll_admin_action(uuid, text, jsonb) from public, anon, authenticated;

-- =========================================================================
-- 3. Create or edit a poll
-- =========================================================================

-- p_options: [{ "id": "<existing option id or null>", "label": "..." }, ...] in display order.
-- Options left out are deleted along with their votes; renamed ones keep theirs.
create or replace function public.admin_save_poll(p_post_id uuid, p_question text, p_options jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  question text := btrim(coalesce(p_question, ''));
  opt jsonb;
  kept uuid[] := '{}';
  pos smallint := 0;
  opt_label text;
  opt_id uuid;
  old_question text;
  old_labels jsonb;
  new_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Only admins can manage polls';
  end if;
  if char_length(question) < 5 then
    raise exception 'Write a question of at least 5 characters';
  end if;
  if jsonb_typeof(p_options) <> 'array' or jsonb_array_length(p_options) not between 2 and 4 then
    raise exception 'A poll needs between 2 and 4 options';
  end if;
  for opt in select * from jsonb_array_elements(p_options) loop
    opt_label := btrim(coalesce(opt ->> 'label', ''));
    if char_length(opt_label) not between 1 and 80 then
      raise exception 'Each option needs a label of 1 to 80 characters';
    end if;
  end loop;

  if p_post_id is null then
    select public.create_poll_post(
      question,
      array(select btrim(e ->> 'label') from jsonb_array_elements(p_options) e)
    ) into new_id;
    perform public.log_poll_admin_action(new_id, 'insert', jsonb_build_object(
      'question', question,
      'options', (select jsonb_agg(btrim(e ->> 'label')) from jsonb_array_elements(p_options) e)
    ));
    return new_id;
  end if;

  select content into old_question from public.posts where id = p_post_id and post_type = 'poll';
  if not found then
    raise exception 'Poll not found';
  end if;
  select coalesce(jsonb_agg(o.label order by o.position), '[]'::jsonb) into old_labels
  from public.post_poll_options o where o.post_id = p_post_id;

  set constraints public.post_poll_options_post_id_position_key deferred;

  for opt in select * from jsonb_array_elements(p_options) loop
    opt_label := btrim(opt ->> 'label');
    opt_id := nullif(opt ->> 'id', '')::uuid;
    if opt_id is not null and exists (select 1 from public.post_poll_options where id = opt_id and post_id = p_post_id) then
      update public.post_poll_options set label = opt_label, position = pos where id = opt_id;
      kept := kept || opt_id;
    else
      insert into public.post_poll_options (post_id, position, label) values (p_post_id, pos, opt_label)
      returning id into opt_id;
      kept := kept || opt_id;
    end if;
    pos := pos + 1;
  end loop;

  delete from public.post_poll_options where post_id = p_post_id and not (id = any(kept));

  update public.posts set content = question, updated_at = now() where id = p_post_id;

  perform public.log_poll_admin_action(
    p_post_id, 'update',
    jsonb_build_object(
      'question', jsonb_build_object('from', old_question, 'to', question),
      'options', jsonb_build_object(
        'from', old_labels,
        'to', (select jsonb_agg(btrim(e ->> 'label')) from jsonb_array_elements(p_options) e)
      )
    )
  );
  return p_post_id;
end;
$$;

-- =========================================================================
-- 4. Close / reopen, reset votes
-- =========================================================================

create or replace function public.admin_set_poll_closed(p_post_id uuid, p_closed boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  was_closed boolean;
begin
  if not public.is_admin() then
    raise exception 'Only admins can manage polls';
  end if;
  select poll_closed_at is not null into was_closed from public.posts where id = p_post_id and post_type = 'poll';
  update public.posts
     set poll_closed_at = case when p_closed then coalesce(poll_closed_at, now()) else null end
   where id = p_post_id and post_type = 'poll';
  if not found then
    raise exception 'Poll not found';
  end if;
  perform public.log_poll_admin_action(p_post_id, 'update',
    jsonb_build_object('voting', jsonb_build_object(
      'from', case when was_closed then 'closed' else 'open' end,
      'to', case when p_closed then 'closed' else 'open' end)));
end;
$$;

create or replace function public.admin_reset_poll_votes(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  cleared int;
begin
  if not public.is_admin() then
    raise exception 'Only admins can manage polls';
  end if;
  delete from public.post_poll_votes where post_id = p_post_id;
  get diagnostics cleared = row_count;
  update public.post_poll_options set votes_count = 0 where post_id = p_post_id;
  perform public.log_poll_admin_action(p_post_id, 'update', jsonb_build_object('votes', jsonb_build_object('from', cleared, 'to', 0)));
end;
$$;

-- =========================================================================
-- 5. Results by voter role (counts only, never who voted)
-- =========================================================================

create or replace function public.admin_poll_breakdown(p_post_id uuid)
returns table (option_id uuid, role text, votes bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can view poll breakdowns';
  end if;
  return query
    select v.option_id, coalesce(u.role, 'unknown')::text, count(*)
    from public.post_poll_votes v
    left join public.user_profiles u on u.user_id = v.user_id
    where v.post_id = p_post_id
    group by v.option_id, u.role;
end;
$$;

revoke all on function public.admin_save_poll(uuid, text, jsonb) from public, anon;
revoke all on function public.admin_set_poll_closed(uuid, boolean) from public, anon;
revoke all on function public.admin_reset_poll_votes(uuid) from public, anon;
revoke all on function public.admin_poll_breakdown(uuid) from public, anon;
grant execute on function public.admin_save_poll(uuid, text, jsonb) to authenticated;
grant execute on function public.admin_set_poll_closed(uuid, boolean) to authenticated;
grant execute on function public.admin_reset_poll_votes(uuid) to authenticated;
grant execute on function public.admin_poll_breakdown(uuid) to authenticated;
