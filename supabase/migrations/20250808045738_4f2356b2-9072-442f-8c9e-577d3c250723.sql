-- Deduplicated backfill and RLS, with safe column setup

-- Ensure profiles columns exist
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='profiles' AND column_name='member_status') THEN
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'member_status') THEN
        CREATE TYPE public.member_status AS ENUM ('active','inactive','pending');
      END IF;
    END $$;
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'verification_status') THEN
        CREATE TYPE public.verification_status AS ENUM ('verified','pending','unverified');
      END IF;
    END $$;
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'collaboration_interest') THEN
        CREATE TYPE public.collaboration_interest AS ENUM ('instructing','picking_up_work','both');
      END IF;
    END $$;
    ALTER TABLE public.profiles
      ADD COLUMN member_status public.member_status NOT NULL DEFAULT 'active',
      ADD COLUMN verification_status public.verification_status NOT NULL DEFAULT 'unverified',
      ADD COLUMN collaboration_interest public.collaboration_interest,
      ADD COLUMN membership_since timestamptz,
      ADD COLUMN last_contact_date timestamptz,
      ADD COLUMN rating_score numeric,
      ADD COLUMN review_count integer;
  END IF;
END $$;

-- Upsert for matters.poster_profile_id (distinct on user_id)
WITH base AS (
  SELECT DISTINCT ON (j.posted_by)
         j.posted_by AS user_id,
         m.poster_profile_id AS profile_id
  FROM public.matters m
  JOIN public.jobs j ON j.id = m.job_id
  WHERE m.poster_profile_id IS NOT NULL AND j.posted_by IS NOT NULL
  ORDER BY j.posted_by, m.poster_profile_id
),
ue AS (SELECT id, email FROM auth.users)
INSERT INTO public.profiles (id, user_id, email, display_name, member_status, verification_status, membership_since, created_at, updated_at)
SELECT b.profile_id, b.user_id, ue.email, split_part(ue.email, '@', 1), 'active', 'unverified', now(), now(), now()
FROM base b
LEFT JOIN ue ON ue.id = b.user_id
ON CONFLICT (user_id) DO UPDATE SET id = EXCLUDED.id, email = COALESCE(EXCLUDED.email, public.profiles.email), display_name = COALESCE(EXCLUDED.display_name, public.profiles.display_name), updated_at = now();

-- Upsert for matter_participants.lawyer_profile_id via threads (distinct on user_id)
WITH mp AS (
  SELECT DISTINCT m.id AS matter_id, m.job_id FROM public.matters m
),
link AS (
  SELECT DISTINCT ON (nt.lawyer_id)
         nt.lawyer_id AS user_id,
         (SELECT mp2.lawyer_profile_id FROM public.matter_participants mp2 WHERE mp2.matter_id = m.id LIMIT 1) AS profile_id
  FROM public.negotiation_threads nt
  JOIN mp m ON m.job_id = nt.job_id
  WHERE EXISTS (SELECT 1 FROM public.matter_participants x WHERE x.matter_id = m.id AND x.lawyer_profile_id IS NOT NULL)
  ORDER BY nt.lawyer_id
),
ue2 AS (SELECT id, email FROM auth.users)
INSERT INTO public.profiles (id, user_id, email, display_name, member_status, verification_status, membership_since, created_at, updated_at)
SELECT l.profile_id, l.user_id, ue2.email, split_part(ue2.email, '@', 1), 'active', 'unverified', now(), now(), now()
FROM link l
LEFT JOIN ue2 ON ue2.id = l.user_id
WHERE l.profile_id IS NOT NULL
ON CONFLICT (user_id) DO UPDATE SET id = EXCLUDED.id, email = COALESCE(EXCLUDED.email, public.profiles.email), display_name = COALESCE(EXCLUDED.display_name, public.profiles.display_name), updated_at = now();

-- Generic backfill for any remaining users
INSERT INTO public.profiles (user_id, email, display_name, member_status, verification_status, membership_since)
SELECT u.id, u.email, split_part(u.email, '@', 1), 'active', 'unverified', now()
FROM auth.users u
LEFT JOIN public.profiles p ON p.user_id = u.id
WHERE p.user_id IS NULL
ON CONFLICT (user_id) DO NOTHING;

-- RLS minimal view policies (idempotent)
ALTER TABLE public.job_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.negotiation_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matter_participants ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='job_responses' AND policyname='Responders or job posters can view job_responses') THEN
    CREATE POLICY "Responders or job posters can view job_responses" ON public.job_responses FOR SELECT USING (auth.uid() = lawyer_id OR auth.uid() IN (SELECT posted_by FROM public.jobs j WHERE j.id = job_id));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='negotiation_threads' AND policyname='Participants can view negotiation_threads') THEN
    CREATE POLICY "Participants can view negotiation_threads" ON public.negotiation_threads FOR SELECT USING (auth.uid() = lawyer_id OR auth.uid() IN (SELECT posted_by FROM public.jobs j WHERE j.id = job_id));
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='matters' AND policyname='Involved users can view matters') THEN
    CREATE POLICY "Involved users can view matters" ON public.matters FOR SELECT USING (auth.uid() IN (SELECT posted_by FROM public.jobs j WHERE j.id = matters.job_id) OR auth.uid() = instructing_lawyer_id OR auth.uid() = responding_lawyer_id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='matter_participants' AND policyname='Participants can view matter_participants') THEN
    CREATE POLICY "Participants can view matter_participants" ON public.matter_participants FOR SELECT USING (auth.uid() IN (SELECT posted_by FROM public.jobs j JOIN public.matters m ON m.job_id = j.id WHERE m.id = matter_participants.matter_id) OR auth.uid() = lawyer_profile_id);
  END IF;
END $$;