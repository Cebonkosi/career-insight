-- Career Insight — short videos on posts.
--
-- Approved contributors, tutors and admins can attach one video (MP4/MOV, up
-- to 50 MB, about 60 seconds — the app compresses it before upload) to a post.
-- Videos live in their own public bucket so the size limit and upload rights
-- are separate from images. Run via `supabase db push`.

-- =========================================================================
-- 1. Bucket
-- =========================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-videos', 'post-videos', true, 50 * 1024 * 1024, array['video/mp4', 'video/quicktime'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Who may post videos: admins and approved contributors (tutors are contributors).
create or replace function public.can_post_video()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_profiles
    where user_id = auth.uid() and (role = 'admin' or (role = 'contributor' and verified))
  );
$$;

create policy "post videos are publicly readable" on storage.objects
  for select using (bucket_id = 'post-videos');
-- Uploads go into the uploader's own folder: post-videos/<user id>/<file>.
create policy "approved contributors upload post videos" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'post-videos'
    and public.can_post_video()
    and (storage.foldername(name))[1] = auth.uid()::text
  );
create policy "owners and admins delete post videos" on storage.objects
  for delete to authenticated using (bucket_id = 'post-videos' and (owner = auth.uid() or public.is_admin()));

-- =========================================================================
-- 2. Posts may only reference videos their author is allowed to post
-- =========================================================================

-- Stops a student or parent from attaching an existing video URL to their own post.
create or replace function public.guard_post_video()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.internal_write() or public.is_admin() then
    return new;
  end if;
  if exists (select 1 from unnest(coalesce(new.media_urls, '{}')) as u where u like '%/post-videos/%')
     and (tg_op = 'INSERT' or new.media_urls is distinct from old.media_urls)
     and not public.can_post_video() then
    raise exception 'Only approved contributors and tutors can post videos';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_post_video on public.posts;
create trigger guard_post_video
  before insert or update on public.posts
  for each row execute function public.guard_post_video();

revoke all on function public.can_post_video() from public, anon;
grant execute on function public.can_post_video() to authenticated;
