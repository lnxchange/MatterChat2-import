-- Contingent payout enhancements: earlier of client payment or timeout, with reminders

-- 1) Job-level configuration
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS contingent_release_days integer NOT NULL DEFAULT 60,
  ADD COLUMN IF NOT EXISTS release_grace_business_days integer NOT NULL DEFAULT 5;

-- 2) Milestone tracking fields for contingent release
ALTER TABLE public.milestones
  ADD COLUMN IF NOT EXISTS completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS completed_by_profile_id uuid,
  ADD COLUMN IF NOT EXISTS client_payment_confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS client_payment_confirmed_by uuid,
  ADD COLUMN IF NOT EXISTS contingent_deadline_at timestamptz,
  ADD COLUMN IF NOT EXISTS release_due_at timestamptz;

-- 3) Link payouts to milestones and record release trigger
ALTER TABLE public.lawyer_payouts
  ADD COLUMN IF NOT EXISTS milestone_id uuid,
  ADD COLUMN IF NOT EXISTS release_trigger text;

-- 4) Payout release requests (reminders/attestations)
CREATE TABLE IF NOT EXISTS public.payout_release_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL,
  milestone_id uuid NOT NULL,
  requested_by uuid NOT NULL,
  requested_to uuid NOT NULL,
  message text,
  status text NOT NULL DEFAULT 'pending',
  response_message text,
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.payout_release_requests ENABLE ROW LEVEL SECURITY;

-- Touch trigger for updated_at
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payout_release_requests_touch ON public.payout_release_requests;
CREATE TRIGGER trg_payout_release_requests_touch
BEFORE UPDATE ON public.payout_release_requests
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 5) RLS Policies
-- Milestones visibility for poster and assigned lawyers
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'milestones' AND policyname = 'Milestones viewable by poster and assigned lawyers'
  ) THEN
    CREATE POLICY "Milestones viewable by poster and assigned lawyers"
    ON public.milestones
    FOR SELECT
    USING (
      (job_id IN (SELECT j.id FROM public.jobs j WHERE j.posted_by = auth.uid()))
      OR (EXISTS (
        SELECT 1 FROM public.matters m WHERE m.job_id = milestones.job_id AND (
          m.instructing_lawyer_id = auth.uid() OR m.responding_lawyer_id = auth.uid()
        )
      ))
      OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'moderator')
    );
  END IF;
END $$;

-- Milestones updates: working lawyer can mark completed; poster/instructing can confirm payment and release metadata
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'milestones' AND policyname = 'Working lawyer can mark milestone completed'
  ) THEN
    CREATE POLICY "Working lawyer can mark milestone completed"
    ON public.milestones
    FOR UPDATE
    USING (
      EXISTS (SELECT 1 FROM public.matters m WHERE m.job_id = milestones.job_id AND m.responding_lawyer_id = auth.uid())
    )
    WITH CHECK (
      EXISTS (SELECT 1 FROM public.matters m WHERE m.job_id = milestones.job_id AND m.responding_lawyer_id = auth.uid())
    );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'milestones' AND policyname = 'Poster or instructing lawyer can confirm client payment'
  ) THEN
    CREATE POLICY "Poster or instructing lawyer can confirm client payment"
    ON public.milestones
    FOR UPDATE
    USING (
      (job_id IN (SELECT j.id FROM public.jobs j WHERE j.posted_by = auth.uid()))
      OR EXISTS (SELECT 1 FROM public.matters m WHERE m.job_id = milestones.job_id AND m.instructing_lawyer_id = auth.uid())
      OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'moderator')
    )
    WITH CHECK (
      (job_id IN (SELECT j.id FROM public.jobs j WHERE j.posted_by = auth.uid()))
      OR EXISTS (SELECT 1 FROM public.matters m WHERE m.job_id = milestones.job_id AND m.instructing_lawyer_id = auth.uid())
      OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'moderator')
    );
  END IF;
END $$;

-- Payout release requests RLS
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'payout_release_requests' AND policyname = 'Release requests visible to parties'
  ) THEN
    CREATE POLICY "Release requests visible to parties"
    ON public.payout_release_requests
    FOR SELECT
    USING (
      requested_by = auth.uid() OR requested_to = auth.uid()
      OR (job_id IN (SELECT j.id FROM public.jobs j WHERE j.posted_by = auth.uid()))
      OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'moderator')
    );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'payout_release_requests' AND policyname = 'Working lawyer can create release requests'
  ) THEN
    CREATE POLICY "Working lawyer can create release requests"
    ON public.payout_release_requests
    FOR INSERT
    WITH CHECK (
      requested_by = auth.uid()
      AND EXISTS (SELECT 1 FROM public.matters m WHERE m.job_id = payout_release_requests.job_id AND m.responding_lawyer_id = auth.uid())
      AND (
        requested_to IN (SELECT j.posted_by FROM public.jobs j WHERE j.id = payout_release_requests.job_id)
        OR requested_to IN (SELECT m.instructing_lawyer_id FROM public.matters m WHERE m.job_id = payout_release_requests.job_id)
      )
    );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'payout_release_requests' AND policyname = 'Requested party can respond to release requests'
  ) THEN
    CREATE POLICY "Requested party can respond to release requests"
    ON public.payout_release_requests
    FOR UPDATE
    USING (requested_to = auth.uid() OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'moderator'))
    WITH CHECK (requested_to = auth.uid() OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'moderator'));
  END IF;
END $$;

-- Indexes to speed up queries
CREATE INDEX IF NOT EXISTS idx_milestones_job ON public.milestones (job_id);
CREATE INDEX IF NOT EXISTS idx_milestones_deadlines ON public.milestones (contingent_deadline_at, release_due_at);
CREATE INDEX IF NOT EXISTS idx_payout_release_requests_job ON public.payout_release_requests (job_id);
CREATE INDEX IF NOT EXISTS idx_payout_release_requests_milestone ON public.payout_release_requests (milestone_id);
