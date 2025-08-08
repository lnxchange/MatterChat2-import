-- Clean repair migration (no nested DO blocks)

-- Create enums if missing
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname='member_status') THEN CREATE TYPE public.member_status AS ENUM ('active','inactive','pending'); END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname='verification_status') THEN CREATE TYPE public.verification_status AS ENUM ('verified','pending','unverified'); END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname='collaboration_interest') THEN CREATE TYPE public.collaboration_interest AS ENUM ('instructing','picking_up_work','both'); END IF; END $$;

-- Ensure profiles has required columns
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS first_name text,
  ADD COLUMN IF NOT EXISTS last_name text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS profile_picture text,
  ADD COLUMN IF NOT EXISTS practice_name text,
  ADD COLUMN IF NOT EXISTS practice_areas text[],
  ADD COLUMN IF NOT EXISTS practice_description text,
  ADD COLUMN IF NOT EXISTS specialization_tags text[],
  ADD COLUMN IF NOT EXISTS work_specialties text,
  ADD COLUMN IF NOT EXISTS about_me text,
  ADD COLUMN IF NOT EXISTS education text,
  ADD COLUMN IF NOT EXISTS achievements text,
  ADD COLUMN IF NOT EXISTS interests text,
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS website text,
  ADD COLUMN IF NOT EXISTS linkedin text,
  ADD COLUMN IF NOT EXISTS time_zone text,
  ADD COLUMN IF NOT EXISTS preferred_communication text,
  ADD COLUMN IF NOT EXISTS abn text,
  ADD COLUMN IF NOT EXISTS member_status public.member_status NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS verification_status public.verification_status NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS collaboration_interest public.collaboration_interest,
  ADD COLUMN IF NOT EXISTS membership_since timestamptz,
  ADD COLUMN IF NOT EXISTS last_contact_date timestamptz,
  ADD COLUMN IF NOT EXISTS rating_score numeric,
  ADD COLUMN IF NOT EXISTS review_count integer;

-- Maintain updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Signup trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, display_name, member_status, verification_status, membership_since)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)), 'active', 'unverified', now())
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Upsert poster profiles (distinct per user)
WITH base AS (
  SELECT DISTINCT ON (j.posted_by) j.posted_by AS user_id, m.poster_profile_id AS profile_id
  FROM public.matters m JOIN public.jobs j ON j.id = m.job_id
  WHERE m.poster_profile_id IS NOT NULL AND j.posted_by IS NOT NULL
  ORDER BY j.posted_by, m.poster_profile_id
), ue AS (SELECT id, email FROM auth.users)
INSERT INTO public.profiles (id, user_id, email, display_name, member_status, verification_status, membership_since, created_at, updated_at)
SELECT b.profile_id, b.user_id, ue.email, split_part(ue.email, '@', 1), 'active', 'unverified', now(), now(), now()
FROM base b LEFT JOIN ue ON ue.id = b.user_id
ON CONFLICT (user_id) DO UPDATE SET id = EXCLUDED.id, email = COALESCE(EXCLUDED.email, public.profiles.email), display_name = COALESCE(EXCLUDED.display_name, public.profiles.display_name), updated_at = now();

-- Upsert participant profiles (distinct per user)
WITH mat AS (SELECT DISTINCT id, job_id FROM public.matters),
link AS (
  SELECT DISTINCT ON (nt.lawyer_id) nt.lawyer_id AS user_id,
         (SELECT mp2.lawyer_profile_id FROM public.matter_participants mp2 WHERE mp2.matter_id = m.id AND mp2.lawyer_profile_id IS NOT NULL LIMIT 1) AS profile_id
  FROM public.negotiation_threads nt JOIN mat m ON m.job_id = nt.job_id
  ORDER BY nt.lawyer_id
), ue2 AS (SELECT id, email FROM auth.users)
INSERT INTO public.profiles (id, user_id, email, display_name, member_status, verification_status, membership_since, created_at, updated_at)
SELECT l.profile_id, l.user_id, ue2.email, split_part(ue2.email, '@', 1), 'active', 'unverified', now(), now(), now()
FROM link l LEFT JOIN ue2 ON ue2.id = l.user_id
WHERE l.profile_id IS NOT NULL
ON CONFLICT (user_id) DO UPDATE SET id = EXCLUDED.id, email = COALESCE(EXCLUDED.email, public.profiles.email), display_name = COALESCE(EXCLUDED.display_name, public.profiles.display_name), updated_at = now();

-- Generic backfill for remaining users
INSERT INTO public.profiles (user_id, email, display_name, member_status, verification_status, membership_since)
SELECT u.id, u.email, split_part(u.email, '@', 1), 'active', 'unverified', now()
FROM auth.users u LEFT JOIN public.profiles p ON p.user_id = u.id
WHERE p.user_id IS NULL ON CONFLICT (user_id) DO NOTHING;

-- RLS policies (view)
ALTER TABLE public.job_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.negotiation_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matter_participants ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='job_responses' AND policyname='Responders or job posters can view job_responses') THEN
  CREATE POLICY "Responders or job posters can view job_responses" ON public.job_responses FOR SELECT USING (auth.uid() = lawyer_id OR auth.uid() IN (SELECT posted_by FROM public.jobs j WHERE j.id = job_id));
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='negotiation_threads' AND policyname='Participants can view negotiation_threads') THEN
  CREATE POLICY "Participants can view negotiation_threads" ON public.negotiation_threads FOR SELECT USING (auth.uid() = lawyer_id OR auth.uid() IN (SELECT posted_by FROM public.jobs j WHERE j.id = job_id));
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='matters' AND policyname='Involved users can view matters') THEN
  CREATE POLICY "Involved users can view matters" ON public.matters FOR SELECT USING (auth.uid() IN (SELECT posted_by FROM public.jobs j WHERE j.id = matters.job_id) OR auth.uid() = instructing_lawyer_id OR auth.uid() = responding_lawyer_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='matter_participants' AND policyname='Participants can view matter_participants') THEN
  CREATE POLICY "Participants can view matter_participants" ON public.matter_participants FOR SELECT USING (auth.uid() IN (SELECT posted_by FROM public.jobs j JOIN public.matters m ON m.job_id = j.id WHERE m.id = matter_participants.matter_id) OR auth.uid() = lawyer_profile_id);
END IF; END $$;