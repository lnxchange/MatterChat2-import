-- Ensure required columns exist on profiles (standalone)
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname='member_status') THEN CREATE TYPE public.member_status AS ENUM ('active','inactive','pending'); END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname='verification_status') THEN CREATE TYPE public.verification_status AS ENUM ('verified','pending','unverified'); END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname='collaboration_interest') THEN CREATE TYPE public.collaboration_interest AS ENUM ('instructing','picking_up_work','both'); END IF; END $$;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS member_status public.member_status NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS verification_status public.verification_status NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS collaboration_interest public.collaboration_interest,
  ADD COLUMN IF NOT EXISTS membership_since timestamptz,
  ADD COLUMN IF NOT EXISTS last_contact_date timestamptz,
  ADD COLUMN IF NOT EXISTS rating_score numeric,
  ADD COLUMN IF NOT EXISTS review_count integer;