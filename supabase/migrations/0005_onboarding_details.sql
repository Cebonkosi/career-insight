-- Career Insight — the details each role gives during onboarding.
-- Students: gender, race, city, province, grade, date of birth, subjects and
-- whether they know their career. Parents: city, province and their
-- children's grades. Contributors and tutors: address, contact number, email,
-- website and bio.
--
-- These columns stay private: user_profiles is readable only by the owner and
-- admins (0004), and profile_cards does not expose them.
-- Run via `supabase db push`.

alter table public.user_profiles
  add column if not exists gender text
    check (gender in ('male', 'female', 'other', 'prefer_not_to_say')),
  add column if not exists race text
    check (race in ('black_african', 'coloured', 'indian_asian', 'white', 'other', 'prefer_not_to_say')),
  add column if not exists date_of_birth date
    check (date_of_birth > date '1900-01-01'),
  add column if not exists knows_career boolean,
  add column if not exists has_child_in_school boolean,
  add column if not exists child_grades int[] not null default '{}'
    check (child_grades <@ array[8, 9, 10, 11, 12]),
  add column if not exists address text;
