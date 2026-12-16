-- Wellfed: first-time coach intro (body profile + TDEE estimate).
-- Additive only. coach_profiles already has row-level security and per-user policies, and the
-- table-level grants cover the new columns, so no policy changes are needed.

alter table public.coach_profiles
  add column if not exists height_in           numeric  check (height_in is null or height_in between 48 and 96),
  add column if not exists starting_weight_lb  numeric  check (starting_weight_lb is null or starting_weight_lb between 70 and 700),
  add column if not exists sex_at_birth        text     check (sex_at_birth is null or sex_at_birth in ('female', 'male', 'unspecified')),
  add column if not exists age_years           integer  check (age_years is null or age_years between 18 and 100),
  add column if not exists activity_level      text     check (activity_level is null or activity_level in ('sedentary', 'light', 'moderate', 'very_active', 'extra_active')),
  add column if not exists goal_type           text     check (goal_type is null or goal_type in ('lose_fat', 'recomp', 'build_muscle', 'maintain')),
  add column if not exists bmr_estimate        integer,
  add column if not exists tdee_estimate       integer,
  -- Set when the intro is finished OR skipped. NULL means "show the intro at next login".
  add column if not exists onboarded_at        timestamptz;

-- Everyone who exists before this migration is treated as already onboarded, so only
-- accounts created from now on see the first-login intro.
update public.coach_profiles set onboarded_at = now() where onboarded_at is null;

insert into public.coach_profiles (user_id, onboarded_at)
select user_id, now() from public.recomp_settings
on conflict (user_id) do update
  set onboarded_at = coalesce(public.coach_profiles.onboarded_at, now());
