-- Fix SELECT RLS policy on job_responses to use profiles mapping so RETURNING works after INSERT
DO $$
BEGIN
  DROP POLICY IF EXISTS "Responders or job posters can view job_responses" ON public.job_responses;

  CREATE POLICY "Responders or job posters can view job_responses"
  ON public.job_responses
  FOR SELECT
  TO authenticated
  USING (
    -- Responding lawyer can view their responses (map auth.uid() -> profiles.id)
    (lawyer_id IN (
      SELECT p.id FROM public.profiles p WHERE p.user_id = (SELECT auth.uid())
    ))
    OR
    -- Job poster can view responses for their job
    (job_id IN (
      SELECT j.id FROM public.jobs j WHERE j.posted_by = (SELECT auth.uid())
    ))
  );
END $$;