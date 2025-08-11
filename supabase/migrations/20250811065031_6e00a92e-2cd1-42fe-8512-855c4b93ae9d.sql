-- Optimized RLS policies and supporting indexes for job_responses counter-offers
-- Includes TO authenticated and (SELECT auth.uid()) performance optimization

-- 1) Create supporting indexes (idempotent)
CREATE INDEX IF NOT EXISTS idx_jobs_posted_by ON public.jobs (posted_by);
CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON public.profiles (user_id);
CREATE INDEX IF NOT EXISTS idx_job_responses_job_id ON public.job_responses (job_id);
CREATE INDEX IF NOT EXISTS idx_job_responses_lawyer_id ON public.job_responses (lawyer_id);

-- 2) Create RLS policies if missing
DO $$
BEGIN
  -- INSERT policy for participants (job poster or responding lawyer)
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
      AND tablename = 'job_responses' 
      AND policyname = 'Participants can insert job_responses'
  ) THEN
    CREATE POLICY "Participants can insert job_responses"
    ON public.job_responses
    FOR INSERT
    TO authenticated
    WITH CHECK (
      -- Job poster inserting
      (job_id IN (
        SELECT j.id FROM public.jobs j 
        WHERE j.id = job_responses.job_id 
          AND j.posted_by = (SELECT auth.uid())
      ))
      OR
      -- Responding lawyer inserting
      (EXISTS (
        SELECT 1 FROM public.profiles p 
        WHERE p.id = job_responses.lawyer_id 
          AND p.user_id = (SELECT auth.uid())
      ))
    );
  END IF;

  -- UPDATE policy for participants (job poster or responding lawyer)
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
      AND tablename = 'job_responses' 
      AND policyname = 'Participants can update job_responses'
  ) THEN
    CREATE POLICY "Participants can update job_responses"
    ON public.job_responses
    FOR UPDATE
    TO authenticated
    USING (
      (job_id IN (
        SELECT j.id FROM public.jobs j 
        WHERE j.id = job_responses.job_id 
          AND j.posted_by = (SELECT auth.uid())
      ))
      OR
      (EXISTS (
        SELECT 1 FROM public.profiles p 
        WHERE p.id = job_responses.lawyer_id 
          AND p.user_id = (SELECT auth.uid())
      ))
    )
    WITH CHECK (
      (job_id IN (
        SELECT j.id FROM public.jobs j 
        WHERE j.id = job_responses.job_id 
          AND j.posted_by = (SELECT auth.uid())
      ))
      OR
      (EXISTS (
        SELECT 1 FROM public.profiles p 
        WHERE p.id = job_responses.lawyer_id 
          AND p.user_id = (SELECT auth.uid())
      ))
    );
  END IF;
END $$;