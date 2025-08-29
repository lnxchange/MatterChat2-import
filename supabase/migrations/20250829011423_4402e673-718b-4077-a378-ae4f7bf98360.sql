-- Fix job_responses RLS so it matches the normalization trigger that converts lawyer_id to auth.users.id

-- 1) Drop existing policies
DROP POLICY IF EXISTS "Participants can insert job_responses" ON public.job_responses;
DROP POLICY IF EXISTS "Participants can update job_responses" ON public.job_responses;
DROP POLICY IF EXISTS "Responders or job posters can view job_responses" ON public.job_responses;

-- 2) Recreate with conditions that work whether lawyer_id is a profile id or user id
-- SELECT
CREATE POLICY "Responders or job posters can view job_responses"
  ON public.job_responses
  FOR SELECT
  USING (
    job_id IN (
      SELECT j.id FROM public.jobs j WHERE j.posted_by = auth.uid()
    )
    OR public.convert_profile_id_to_auth_id(lawyer_id) = auth.uid()
  );

-- INSERT
CREATE POLICY "Participants can insert job_responses"
  ON public.job_responses
  FOR INSERT
  WITH CHECK (
    job_id IN (
      SELECT j.id FROM public.jobs j WHERE j.posted_by = auth.uid()
    )
    OR public.convert_profile_id_to_auth_id(lawyer_id) = auth.uid()
  );

-- UPDATE
CREATE POLICY "Participants can update job_responses"
  ON public.job_responses
  FOR UPDATE
  USING (
    job_id IN (
      SELECT j.id FROM public.jobs j WHERE j.posted_by = auth.uid()
    )
    OR public.convert_profile_id_to_auth_id(lawyer_id) = auth.uid()
  )
  WITH CHECK (
    job_id IN (
      SELECT j.id FROM public.jobs j WHERE j.posted_by = auth.uid()
    )
    OR public.convert_profile_id_to_auth_id(lawyer_id) = auth.uid()
  );

-- 3) Normalize any legacy rows where lawyer_id still holds a profile id
SELECT public.migrate_job_responses_ids();