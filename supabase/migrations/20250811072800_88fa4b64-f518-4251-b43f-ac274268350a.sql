
-- 1) Ensure negotiation_threads has a unique constraint to prevent duplicates
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'negotiation_threads_job_lawyer_key'
      AND conrelid = 'public.negotiation_threads'::regclass
  ) THEN
    ALTER TABLE public.negotiation_threads
      ADD CONSTRAINT negotiation_threads_job_lawyer_key UNIQUE (job_id, lawyer_id);
  END IF;
END $$;

-- 2) Normalize RLS on negotiation_threads to correctly map auth.uid() -> profiles.id
ALTER TABLE public.negotiation_threads ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  -- Drop any existing policies so we can recreate cleanly
  PERFORM 1
  FROM pg_policies
  WHERE schemaname='public' AND tablename='negotiation_threads';

  -- Drop known policy names if present
  DROP POLICY IF EXISTS "Users can view threads for their jobs or responses" ON public.negotiation_threads;
  DROP POLICY IF EXISTS "Users can create threads for their responses" ON public.negotiation_threads;
  DROP POLICY IF EXISTS "Users can update threads they're involved in" ON public.negotiation_threads;
  DROP POLICY IF EXISTS "Participants can view negotiation_threads" ON public.negotiation_threads;
  DROP POLICY IF EXISTS "Participants can insert negotiation_threads" ON public.negotiation_threads;
  DROP POLICY IF EXISTS "Participants can update negotiation_threads" ON public.negotiation_threads;

  -- Recreate consistent, correct policies (explicitly scoped to authenticated users)
  CREATE POLICY "Participants can view negotiation_threads"
  ON public.negotiation_threads
  FOR SELECT
  TO authenticated
  USING (
    job_id IN (SELECT id FROM public.jobs WHERE posted_by = auth.uid())
    OR lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  );

  CREATE POLICY "Participants can insert negotiation_threads"
  ON public.negotiation_threads
  FOR INSERT
  TO authenticated
  WITH CHECK (
    job_id IN (SELECT id FROM public.jobs WHERE posted_by = auth.uid())
    OR lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  );

  CREATE POLICY "Participants can update negotiation_threads"
  ON public.negotiation_threads
  FOR UPDATE
  TO authenticated
  USING (
    job_id IN (SELECT id FROM public.jobs WHERE posted_by = auth.uid())
    OR lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  )
  WITH CHECK (
    job_id IN (SELECT id FROM public.jobs WHERE posted_by = auth.uid())
    OR lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  );
END $$;

-- 3) Align job_responses RLS (idempotent) to ensure SELECT/INSERT/UPDATE work with profiles mapping
ALTER TABLE public.job_responses ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  DROP POLICY IF EXISTS "Responders or job posters can view job_responses" ON public.job_responses;
  DROP POLICY IF EXISTS "Participants can insert job_responses" ON public.job_responses;
  DROP POLICY IF EXISTS "Participants can update job_responses" ON public.job_responses;

  CREATE POLICY "Responders or job posters can view job_responses"
  ON public.job_responses
  FOR SELECT
  TO authenticated
  USING (
    job_id IN (SELECT id FROM public.jobs WHERE posted_by = auth.uid())
    OR lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  );

  CREATE POLICY "Participants can insert job_responses"
  ON public.job_responses
  FOR INSERT
  TO authenticated
  WITH CHECK (
    job_id IN (SELECT id FROM public.jobs WHERE posted_by = auth.uid())
    OR lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  );

  CREATE POLICY "Participants can update job_responses"
  ON public.job_responses
  FOR UPDATE
  TO authenticated
  USING (
    job_id IN (SELECT id FROM public.jobs WHERE posted_by = auth.uid())
    OR lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  )
  WITH CHECK (
    job_id IN (SELECT id FROM public.jobs WHERE posted_by = auth.uid())
    OR lawyer_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  );
END $$;

-- 4) Create SECURITY DEFINER trigger to auto-create/refresh negotiation thread after any job_responses insert
CREATE OR REPLACE FUNCTION public.ensure_negotiation_thread_after_response()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Ensure a thread exists and always points to the latest response
  INSERT INTO public.negotiation_threads (job_id, lawyer_id, current_active_response_id, whose_turn, thread_status)
  VALUES (NEW.job_id, NEW.lawyer_id, NEW.id, 'job_poster', 'negotiating')
  ON CONFLICT (job_id, lawyer_id)
  DO UPDATE
    SET current_active_response_id = EXCLUDED.current_active_response_id,
        updated_at = now();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_job_responses_ensure_thread ON public.job_responses;
CREATE TRIGGER trg_job_responses_ensure_thread
AFTER INSERT ON public.job_responses
FOR EACH ROW
EXECUTE FUNCTION public.ensure_negotiation_thread_after_response();
