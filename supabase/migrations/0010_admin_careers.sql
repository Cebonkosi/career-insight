-- Career Insight — full career management from the admin console.
--
-- Admins already have full write access to public.careers (0001). This adds
-- what the admin Careers manager relies on:
--   * every create / edit / delete of a career lands in the admin audit log,
--   * deleting a career removes it from learners' saved items and from other
--     careers' "related careers" lists, so nothing points at a missing row,
--   * updated_at is kept current on every write,
--   * indexes for the admin list's status / category filters.

-- 1. Audit log -------------------------------------------------------------
drop trigger if exists audit_careers on public.careers;
create trigger audit_careers after insert or update or delete on public.careers
  for each row execute function public.audit_admin_change();

-- 2. Clean up references when a career is deleted --------------------------
create or replace function public.cleanup_deleted_career()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.saved_items where item_type = 'career' and item_id = old.id;
  -- Internal write: don't log each related-careers tidy-up as a separate admin edit.
  perform set_config('app.internal_write', 'on', true);
  update public.careers
     set related_careers = array_remove(related_careers, old.id)
   where old.id = any(related_careers);
  perform set_config('app.internal_write', 'off', true);
  return old;
end;
$$;

drop trigger if exists cleanup_deleted_career on public.careers;
create trigger cleanup_deleted_career after delete on public.careers
  for each row execute function public.cleanup_deleted_career();

-- 3. updated_at ------------------------------------------------------------
create or replace function public.touch_career_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists touch_career_updated_at on public.careers;
create trigger touch_career_updated_at before update on public.careers
  for each row execute function public.touch_career_updated_at();

-- 4. Indexes ---------------------------------------------------------------
create index if not exists careers_status_idx on public.careers (status, updated_at desc);
create index if not exists careers_category_idx on public.careers (category);
