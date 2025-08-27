
-- 1) Add missing profile columns (idempotent)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS first_name text,
  ADD COLUMN IF NOT EXISTS last_name text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS practice_name text,
  ADD COLUMN IF NOT EXISTS practice_areas text[] DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS about_me text,
  ADD COLUMN IF NOT EXISTS linkedin text,
  ADD COLUMN IF NOT EXISTS website text,
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS preferred_communication text,
  ADD COLUMN IF NOT EXISTS practice_description text,
  ADD COLUMN IF NOT EXISTS abn text,
  ADD COLUMN IF NOT EXISTS work_specialties text,
  ADD COLUMN IF NOT EXISTS education text,
  ADD COLUMN IF NOT EXISTS interests text,
  ADD COLUMN IF NOT EXISTS achievements text,
  ADD COLUMN IF NOT EXISTS profile_picture text,
  ADD COLUMN IF NOT EXISTS original_profile_picture text,
  ADD COLUMN IF NOT EXISTS specialization_tags text[] DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS time_zone text;

-- 2) Backfill basic names from display_name/email (best effort)
UPDATE public.profiles
SET
  first_name = COALESCE(first_name, NULLIF(initcap(split_part(display_name, ' ', 1)), '')),
  last_name  = COALESCE(last_name, NULLIF(initcap(split_part(display_name, ' ', 2)), ''))
WHERE first_name IS NULL
   OR last_name IS NULL;

-- Ensure membership_since exists for sorting
UPDATE public.profiles
SET membership_since = now()
WHERE membership_since IS NULL;

-- Standardize arrays to empty arrays for faster overlap/contains queries
UPDATE public.profiles
SET practice_areas = '{}'::text[]
WHERE practice_areas IS NULL;

UPDATE public.profiles
SET specialization_tags = '{}'::text[]
WHERE specialization_tags IS NULL;

-- 3) Performance indexes for search and listing
CREATE INDEX IF NOT EXISTS idx_profiles_practice_areas_gin
  ON public.profiles USING GIN (practice_areas);

CREATE INDEX IF NOT EXISTS idx_profiles_specialization_tags_gin
  ON public.profiles USING GIN (specialization_tags);

CREATE INDEX IF NOT EXISTS idx_profiles_membership_since
  ON public.profiles (membership_since DESC);

CREATE INDEX IF NOT EXISTS idx_profiles_rating
  ON public.profiles (rating_score DESC, review_count DESC);

CREATE INDEX IF NOT EXISTS idx_profiles_member_status
  ON public.profiles (member_status);

CREATE INDEX IF NOT EXISTS idx_profiles_verification_status
  ON public.profiles (verification_status);

CREATE INDEX IF NOT EXISTS idx_profiles_collaboration_interest
  ON public.profiles (collaboration_interest);

-- 4) RLS: allow authenticated users to view active member profiles
-- Keep existing “Users can view their own profile” and “Users can update their own profile”.
DROP POLICY IF EXISTS "Authenticated can view active member profiles" ON public.profiles;
CREATE POLICY "Authenticated can view active member profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (member_status = 'active');

-- 5) Harden and extend signup trigger to include first/last name from metadata when present
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (
    user_id,
    email,
    display_name,
    member_status,
    verification_status,
    membership_since,
    first_name,
    last_name
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    'active',
    'unverified',
    now(),
    NULLIF(NEW.raw_user_meta_data->>'first_name', ''),
    NULLIF(NEW.raw_user_meta_data->>'last_name', '')
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Ensure the trigger exists
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
