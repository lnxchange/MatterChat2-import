-- Execute upserts and generic backfill now that columns exist

-- Posters (only for users that exist)
WITH base AS (
  SELECT DISTINCT ON (j.posted_by) j.posted_by AS user_id, m.poster_profile_id AS profile_id
  FROM public.matters m JOIN public.jobs j ON j.id = m.job_id
  WHERE m.poster_profile_id IS NOT NULL AND j.posted_by IS NOT NULL
  ORDER BY j.posted_by, m.poster_profile_id
), ue AS (SELECT id, email FROM auth.users)
INSERT INTO public.profiles (id, user_id, email, display_name, member_status, verification_status, membership_since, created_at, updated_at)
SELECT b.profile_id, b.user_id, ue.email, split_part(ue.email, '@', 1), 'active', 'unverified', now(), now(), now()
FROM base b JOIN ue ON ue.id = b.user_id
ON CONFLICT (user_id) DO UPDATE SET id = EXCLUDED.id, email = COALESCE(EXCLUDED.email, public.profiles.email), display_name = COALESCE(EXCLUDED.display_name, public.profiles.display_name), updated_at = now();

-- Participants via threads (only for users that exist)
WITH mat AS (SELECT DISTINCT id, job_id FROM public.matters),
link AS (
  SELECT DISTINCT ON (nt.lawyer_id) nt.lawyer_id AS user_id,
         (SELECT mp2.lawyer_profile_id FROM public.matter_participants mp2 WHERE mp2.matter_id = m.id AND mp2.lawyer_profile_id IS NOT NULL LIMIT 1) AS profile_id
  FROM public.negotiation_threads nt JOIN mat m ON m.job_id = nt.job_id
  ORDER BY nt.lawyer_id
), ue2 AS (SELECT id, email FROM auth.users)
INSERT INTO public.profiles (id, user_id, email, display_name, member_status, verification_status, membership_since, created_at, updated_at)
SELECT l.profile_id, l.user_id, ue2.email, split_part(ue2.email, '@', 1), 'active', 'unverified', now(), now(), now()
FROM link l JOIN ue2 ON ue2.id = l.user_id
WHERE l.profile_id IS NOT NULL
ON CONFLICT (user_id) DO UPDATE SET id = EXCLUDED.id, email = COALESCE(EXCLUDED.email, public.profiles.email), display_name = COALESCE(EXCLUDED.display_name, public.profiles.display_name), updated_at = now();

-- Generic backfill
INSERT INTO public.profiles (user_id, email, display_name, member_status, verification_status, membership_since)
SELECT u.id, u.email, split_part(u.email, '@', 1), 'active', 'unverified', now()
FROM auth.users u LEFT JOIN public.profiles p ON p.user_id = u.id
WHERE p.user_id IS NULL ON CONFLICT (user_id) DO NOTHING;