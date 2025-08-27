-- Create minimal SELECT policies for core tables (idempotent)
ALTER TABLE public.job_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.negotiation_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matter_participants ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='job_responses' AND policyname='Responders or job posters can view job_responses'
  ) THEN
    CREATE POLICY "Responders or job posters can view job_responses"
    ON public.job_responses FOR SELECT
    USING (auth.uid() = lawyer_id OR auth.uid() IN (SELECT posted_by FROM public.jobs j WHERE j.id = job_id));
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='negotiation_threads' AND policyname='Participants can view negotiation_threads'
  ) THEN
    CREATE POLICY "Participants can view negotiation_threads"
    ON public.negotiation_threads FOR SELECT
    USING (auth.uid() = lawyer_id OR auth.uid() IN (SELECT posted_by FROM public.jobs j WHERE j.id = job_id));
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='matters' AND policyname='Involved users can view matters'
  ) THEN
    CREATE POLICY "Involved users can view matters"
    ON public.matters FOR SELECT
    USING (
      auth.uid() IN (SELECT posted_by FROM public.jobs j WHERE j.id = matters.job_id)
      OR auth.uid() = instructing_lawyer_id
      OR auth.uid() = responding_lawyer_id
    );
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='matter_participants' AND policyname='Participants can view matter_participants'
  ) THEN
    CREATE POLICY "Participants can view matter_participants"
    ON public.matter_participants FOR SELECT
    USING (
      auth.uid() IN (
        SELECT posted_by FROM public.jobs j JOIN public.matters m ON m.job_id = j.id WHERE m.id = matter_participants.matter_id
      ) OR auth.uid() = lawyer_profile_id
    );
  END IF;
END $$;