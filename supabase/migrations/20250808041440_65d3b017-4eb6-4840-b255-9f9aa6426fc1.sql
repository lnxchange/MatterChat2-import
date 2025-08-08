-- Fix backfill logic to respect unique(user_id) and set required IDs for referenced rows
-- 1) Upsert for matters.poster_profile_id -> set id to referenced value when same user
WITH missing_posters AS (
  SELECT DISTINCT m.poster_profile_id AS profile_id, j.posted_by AS user_id
  FROM public.matters m
  LEFT JOIN public.profiles p ON p.id = m.poster_profile_id
  LEFT JOIN public.jobs j ON j.id = m.job_id
  WHERE m.poster_profile_id IS NOT NULL AND j.posted_by IS NOT NULL
),
user_emails AS (
  SELECT id, email FROM auth.users
)
INSERT INTO public.profiles (id, user_id, email, display_name, member_status, verification_status, membership_since, created_at, updated_at)
SELECT mp.profile_id, mp.user_id, ue.email, split_part(ue.email, '@', 1), 'active', 'unverified', COALESCE(now(), now()), now(), now()
FROM missing_posters mp
LEFT JOIN user_emails ue ON ue.id = mp.user_id
ON CONFLICT (user_id) DO UPDATE SET
  id = EXCLUDED.id,
  email = COALESCE(EXCLUDED.email, public.profiles.email),
  display_name = COALESCE(EXCLUDED.display_name, public.profiles.display_name),
  updated_at = now();

-- 2) Upsert for matter_participants.lawyer_profile_id inferred via threads
WITH missing_parts AS (
  SELECT DISTINCT mp.lawyer_profile_id AS profile_id, m.job_id
  FROM public.matter_participants mp
  JOIN public.matters m ON m.id = mp.matter_id
),
thread_users AS (
  SELECT DISTINCT nt.job_id, nt.lawyer_id AS user_id FROM public.negotiation_threads nt
),
resolved AS (
  SELECT mp.profile_id, tu.user_id FROM missing_parts mp
  JOIN thread_users tu ON tu.job_id = mp.job_id
),
user_emails2 AS (
  SELECT id, email FROM auth.users
)
INSERT INTO public.profiles (id, user_id, email, display_name, member_status, verification_status, membership_since, created_at, updated_at)
SELECT r.profile_id, r.user_id, u.email, split_part(u.email, '@', 1), 'active', 'unverified', COALESCE(now(), now()), now(), now()
FROM resolved r
LEFT JOIN user_emails2 u ON u.id = r.user_id
ON CONFLICT (user_id) DO UPDATE SET
  id = EXCLUDED.id,
  email = COALESCE(EXCLUDED.email, public.profiles.email),
  display_name = COALESCE(EXCLUDED.display_name, public.profiles.display_name),
  updated_at = now();

-- 3) Generic backfill for any remaining users w/o profile
INSERT INTO public.profiles (user_id, email, display_name, member_status, verification_status, membership_since)
SELECT u.id, u.email, split_part(u.email, '@', 1), 'active', 'unverified', now()
FROM auth.users u
LEFT JOIN public.profiles p ON p.user_id = u.id
WHERE p.user_id IS NULL
ON CONFLICT (user_id) DO NOTHING;