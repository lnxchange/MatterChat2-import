-- RLS policy to allow job posters to insert job_distributions rows
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
      AND tablename = 'job_distributions' 
      AND policyname = 'Job posters can create job distributions'
  ) THEN
    CREATE POLICY "Job posters can create job distributions"
    ON public.job_distributions
    FOR INSERT
    WITH CHECK (
      job_id IN (
        SELECT j.id 
        FROM public.jobs j
        WHERE j.posted_by = auth.uid()
      )
    );
  END IF;
END $$;