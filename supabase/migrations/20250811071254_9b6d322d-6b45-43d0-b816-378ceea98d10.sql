-- Fix RLS policies for job_responses to correctly map auth.uid() to profiles.id
DO $$
BEGIN
  -- Drop existing policies to recreate with correct logic
  DROP POLICY IF EXISTS "Participants can insert job_responses" ON public.job_responses;
  DROP POLICY IF EXISTS "Participants can update job_responses" ON public.job_responses;

  -- Allow participants to INSERT job_responses
  CREATE POLICY "Participants can insert job_responses"
  ON public.job_responses
  FOR INSERT
  TO authenticated
  WITH CHECK (
    -- Responding lawyer inserting their own response (uses profile mapping)
    (lawyer_id IN (
      SELECT p.id FROM public.profiles p 
      WHERE p.user_id = (SELECT auth.uid())
    ))
    OR
    -- Job poster inserting for their job
    (job_id IN (
      SELECT j.id 
      FROM public.jobs j 
      WHERE j.id = job_responses.job_id 
        AND j.posted_by = (SELECT auth.uid())
    ))
  );

  -- Allow participants to UPDATE job_responses  
  CREATE POLICY "Participants can update job_responses"
  ON public.job_responses
  FOR UPDATE
  TO authenticated
  USING (
    -- Responding lawyer updating their own response (uses profile mapping)
    (lawyer_id IN (
      SELECT p.id FROM public.profiles p 
      WHERE p.user_id = (SELECT auth.uid())
    ))
    OR
    -- Job poster updating responses to their job
    (job_id IN (
      SELECT j.id 
      FROM public.jobs j 
      WHERE j.id = job_responses.job_id 
        AND j.posted_by = (SELECT auth.uid())
    ))
  )
  WITH CHECK (
    -- Same conditions for the updated values
    (lawyer_id IN (
      SELECT p.id FROM public.profiles p 
      WHERE p.user_id = (SELECT auth.uid())
    ))
    OR
    (job_id IN (
      SELECT j.id 
      FROM public.jobs j 
      WHERE j.id = job_responses.job_id 
        AND j.posted_by = (SELECT auth.uid())
    ))
  );
END $$;

-- Optional: keep existing SELECT policy unchanged, but consider updating similarly if needed
