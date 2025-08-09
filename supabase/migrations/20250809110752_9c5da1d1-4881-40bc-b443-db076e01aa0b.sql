
-- 1) Add FK from matter_participants.lawyer_profile_id -> profiles.id
-- Use a named constraint and index for performance. ON DELETE SET NULL since column is nullable.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'matter_participants_lawyer_profile_id_fkey'
  ) THEN
    ALTER TABLE public.matter_participants
      ADD CONSTRAINT matter_participants_lawyer_profile_id_fkey
      FOREIGN KEY (lawyer_profile_id)
      REFERENCES public.profiles(id)
      ON UPDATE CASCADE
      ON DELETE SET NULL;
  END IF;
END$$;

-- Index to speed up lookups by lawyer_profile_id
CREATE INDEX IF NOT EXISTS idx_matter_participants_lawyer_profile_id
  ON public.matter_participants(lawyer_profile_id);

-- 2) Helper function to map auth.uid() -> profiles.id (used in RLS)
-- Ensure fixed search_path and SECURITY DEFINER
CREATE OR REPLACE FUNCTION public.current_profile_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT p.id
  FROM public.profiles p
  WHERE p.user_id = auth.uid()
  LIMIT 1
$$;

-- 3) Replace the SELECT policy on matter_participants to correctly authorize participants
-- Drop existing policy (if it exists) then create the corrected one
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename  = 'matter_participants'
      AND policyname = 'Participants can view matter_participants'
  ) THEN
    DROP POLICY "Participants can view matter_participants" ON public.matter_participants;
  END IF;
END$$;

CREATE POLICY "Participants can view matter_participants"
  ON public.matter_participants
  FOR SELECT
  USING (
    -- Job poster of the linked matter
    auth.uid() IN (
      SELECT j.posted_by
      FROM public.jobs j
      JOIN public.matters m ON m.job_id = j.id
      WHERE m.id = matter_participants.matter_id
    )
    OR
    -- The participant linked to this row (compare profile IDs safely)
    matter_participants.lawyer_profile_id = public.current_profile_id()
    OR
    -- Staff overrides
    has_role(auth.uid(), 'admin'::app_role)
    OR
    has_role(auth.uid(), 'moderator'::app_role)
  );
