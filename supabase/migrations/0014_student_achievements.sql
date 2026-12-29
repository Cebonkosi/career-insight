-- Career Insight — student achievements (Prefect, Toastmasters, ...).
--
-- Students list their achievements on their own profile. Unlike school, grade
-- and contact details, these are public to signed-in users through
-- profile_cards, so people and organisations can see them before following.

create or replace function public.valid_achievements(items text[])
returns boolean
language sql
immutable
set search_path = public
as $$
  select cardinality(items) <= 10
    and coalesce(array_ndims(items), 1) = 1
    and not exists (
      select 1 from unnest(items) as item
      where item is null or char_length(btrim(item)) not between 1 and 80
    );
$$;

alter table public.user_profiles
  add column if not exists achievements text[] not null default '{}'
    constraint user_profiles_achievements_check check (public.valid_achievements(achievements));

-- Same view as 0004 with achievements added at the end, for students only.
create or replace view public.profile_cards as
  select
    user_id,
    role,
    display_name,
    avatar_url,
    bio,
    province,
    contributor_type,
    organization_name,
    organization_logo,
    website,
    verified,
    followers_count,
    following_count,
    created_at,
    case when role = 'student' then achievements else '{}'::text[] end as achievements
  from public.user_profiles
  where onboarding_complete;
