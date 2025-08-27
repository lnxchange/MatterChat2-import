-- 1) Restore rich profiles schema, signup trigger, and backfill
-- Create enums if missing
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'member_status') THEN
    CREATE TYPE public.member_status AS ENUM ('active','inactive','pending');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'verification_status') THEN
    CREATE TYPE public.verification_status AS ENUM ('verified','pending','unverified');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'collaboration_interest') THEN
    CREATE TYPE public.collaboration_interest AS ENUM ('instructing','picking_up_work','both');
  END IF;
END $$;

-- Add missing columns to profiles (id, user_id, email, display_name already exist)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='profiles' AND column_name='first_name') THEN
    ALTER TABLE public.profiles
      ADD COLUMN first_name text,
      ADD COLUMN last_name text,
      ADD COLUMN phone text,
      ADD COLUMN profile_picture text,
      ADD COLUMN practice_name text,
      ADD COLUMN practice_areas text[],
      ADD COLUMN practice_description text,
      ADD COLUMN specialization_tags text[],
      ADD COLUMN work_specialties text,
      ADD COLUMN about_me text,
      ADD COLUMN education text,
      ADD COLUMN achievements text,
      ADD COLUMN interests text,
      ADD COLUMN address text,
      ADD COLUMN website text,
      ADD COLUMN linkedin text,
      ADD COLUMN time_zone text,
      ADD COLUMN preferred_communication text,
      ADD COLUMN abn text,
      ADD COLUMN member_status public.member_status NOT NULL DEFAULT 'active',
      ADD COLUMN verification_status public.verification_status NOT NULL DEFAULT 'unverified',
      ADD COLUMN collaboration_interest public.collaboration_interest,
      ADD COLUMN membership_since timestamptz,
      ADD COLUMN last_contact_date timestamptz,
      ADD COLUMN rating_score numeric,
      ADD COLUMN review_count integer;
  END IF;
END $$;

-- Profiles updated_at helper (generic)
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, display_name, member_status, verification_status, collaboration_interest, membership_since)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    'active',
    'unverified',
    NULL,
    now()
  )
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill missing basic profiles for existing users without a profile
INSERT INTO public.profiles (user_id, email, display_name, member_status, verification_status, membership_since)
SELECT u.id, u.email, split_part(u.email, '@', 1), 'active', 'unverified', now()
FROM auth.users u
LEFT JOIN public.profiles p ON p.user_id = u.id
WHERE p.user_id IS NULL;

-- Backfill specific missing profile IDs referenced by matters and matter_participants
-- 1) For matters.poster_profile_id, derive user from related job.posted_by
WITH missing_posters AS (
  SELECT DISTINCT m.poster_profile_id AS profile_id, j.posted_by AS user_id
  FROM public.matters m
  LEFT JOIN public.profiles p ON p.id = m.poster_profile_id
  LEFT JOIN public.jobs j ON j.id = m.job_id
  WHERE m.poster_profile_id IS NOT NULL AND p.id IS NULL AND j.posted_by IS NOT NULL
),
user_emails AS (
  SELECT id, email FROM auth.users
)
INSERT INTO public.profiles (id, user_id, email, display_name, member_status, verification_status, membership_since, created_at, updated_at)
SELECT mp.profile_id, mp.user_id, ue.email, split_part(ue.email, '@', 1), 'active', 'unverified', now(), now(), now()
FROM missing_posters mp
LEFT JOIN user_emails ue ON ue.id = mp.user_id
ON CONFLICT (id) DO NOTHING;

-- 2) For matter_participants.lawyer_profile_id, infer user via negotiation_threads on same job
WITH missing_parts AS (
  SELECT DISTINCT mp.lawyer_profile_id AS profile_id, m.job_id
  FROM public.matter_participants mp
  JOIN public.matters m ON m.id = mp.matter_id
  LEFT JOIN public.profiles p ON p.id = mp.lawyer_profile_id
  WHERE mp.lawyer_profile_id IS NOT NULL AND p.id IS NULL
),
thread_users AS (
  SELECT DISTINCT nt.job_id, nt.lawyer_id AS user_id FROM public.negotiation_threads nt
),
resolved AS (
  SELECT mp.profile_id, tu.user_id FROM missing_parts mp
  JOIN thread_users tu ON tu.job_id = mp.job_id
)
INSERT INTO public.profiles (id, user_id, email, display_name, member_status, verification_status, membership_since, created_at, updated_at)
SELECT r.profile_id, r.user_id, u.email, split_part(u.email, '@', 1), 'active', 'unverified', now(), now(), now()
FROM resolved r
LEFT JOIN auth.users u ON u.id = r.user_id
ON CONFLICT (id) DO NOTHING;

-- 2) RLS: fix critical tables currently enabled with no policies
-- Ensure RLS is enabled
ALTER TABLE public.job_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.negotiation_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matter_participants ENABLE ROW LEVEL SECURITY;

-- job_responses policies
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='job_responses' AND policyname='Responders or job posters can view job_responses'
  ) THEN
    CREATE POLICY "Responders or job posters can view job_responses"
    ON public.job_responses
    FOR SELECT
    USING (
      auth.uid() = lawyer_id OR auth.uid() IN (SELECT posted_by FROM public.jobs j WHERE j.id = job_id)
    );
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='job_responses' AND policyname='Responders can insert their own job_responses'
  ) THEN
    CREATE POLICY "Responders can insert their own job_responses"
    ON public.job_responses
    FOR INSERT
    WITH CHECK (auth.uid() = lawyer_id);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='job_responses' AND policyname='Responders can update their own job_responses'
  ) THEN
    CREATE POLICY "Responders can update their own job_responses"
    ON public.job_responses
    FOR UPDATE
    USING (auth.uid() = lawyer_id);
  END IF;
END $$;

-- negotiation_threads policies
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='negotiation_threads' AND policyname='Participants can view negotiation_threads'
  ) THEN
    CREATE POLICY "Participants can view negotiation_threads"
    ON public.negotiation_threads
    FOR SELECT
    USING (
      auth.uid() = lawyer_id OR auth.uid() IN (SELECT posted_by FROM public.jobs j WHERE j.id = job_id)
    );
  END IF;
END $$;

-- matters policies
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='matters' AND policyname='Involved users can view matters'
  ) THEN
    CREATE POLICY "Involved users can view matters"
    ON public.matters
    FOR SELECT
    USING (
      auth.uid() IN (
        SELECT posted_by FROM public.jobs j WHERE j.id = matters.job_id
      )
      OR auth.uid() = instructing_lawyer_id
      OR auth.uid() = responding_lawyer_id
    );
  END IF;
END $$;

-- matter_participants policies
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='matter_participants' AND policyname='Participants can view matter_participants'
  ) THEN
    CREATE POLICY "Participants can view matter_participants"
    ON public.matter_participants
    FOR SELECT
    USING (
      auth.uid() IN (
        SELECT posted_by FROM public.jobs j
        JOIN public.matters m ON m.job_id = j.id
        WHERE m.id = matter_participants.matter_id
      ) OR auth.uid() = lawyer_profile_id
    );
  END IF;
END $$;

-- Optional: tighten INSERT/UPDATE later once UI flows require it
