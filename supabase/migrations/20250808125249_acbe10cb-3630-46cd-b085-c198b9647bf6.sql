-- Fix migration: remove unsupported IF NOT EXISTS from CREATE POLICY and make policies idempotent

-- 1) Extend jobs with flags
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS client_payment_contingent boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS fee_split_enabled boolean NOT NULL DEFAULT false;

-- 2) Fee split rules per job
CREATE TABLE IF NOT EXISTS public.fee_split_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL,
  beneficiary_role text NOT NULL DEFAULT 'responding_lawyer', -- e.g., 'responding_lawyer' | 'initiating_lawyer' | 'third_party'
  beneficiary_profile_id uuid NULL, -- optional direct beneficiary
  percentage numeric NOT NULL CHECK (percentage >= 0 AND percentage <= 100),
  fixed_amount numeric NULL, -- optional fixed amount component
  cap_amount numeric NULL,
  notes text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.fee_split_rules ENABLE ROW LEVEL SECURITY;

-- Fee Split Policies (idempotent)
DROP POLICY IF EXISTS "Fee split viewable by poster, responders, and staff" ON public.fee_split_rules;
CREATE POLICY "Fee split viewable by poster, responders, and staff"
ON public.fee_split_rules
FOR SELECT
USING (
  (job_id IN (SELECT id FROM public.jobs j WHERE j.posted_by = auth.uid()))
  OR (job_id IN (SELECT r.job_id FROM public.job_responses r WHERE r.lawyer_id = auth.uid()))
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'moderator'::app_role)
);

DROP POLICY IF EXISTS "Fee split manageable by poster and staff" ON public.fee_split_rules;
CREATE POLICY "Fee split manageable by poster and staff"
ON public.fee_split_rules
FOR ALL
USING (
  (job_id IN (SELECT id FROM public.jobs j WHERE j.posted_by = auth.uid()))
  OR has_role(auth.uid(), 'admin'::app_role)
)
WITH CHECK (
  (job_id IN (SELECT id FROM public.jobs j WHERE j.posted_by = auth.uid()))
  OR has_role(auth.uid(), 'admin'::app_role)
);

-- 3) Client bills to model end-client invoicing and payment status
CREATE TABLE IF NOT EXISTS public.client_bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL,
  matter_id uuid NULL,
  invoice_number text UNIQUE,
  amount numeric NOT NULL,
  currency text NOT NULL DEFAULT 'usd',
  status text NOT NULL DEFAULT 'draft', -- draft | sent | partially_paid | paid | cancelled
  issued_at timestamptz NOT NULL DEFAULT now(),
  due_at timestamptz NULL,
  paid_at timestamptz NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.client_bills ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Client bills viewable by poster, participants, and staff" ON public.client_bills;
CREATE POLICY "Client bills viewable by poster, participants, and staff"
ON public.client_bills
FOR SELECT
USING (
  (job_id IN (SELECT id FROM public.jobs j WHERE j.posted_by = auth.uid()))
  OR (matter_id IN (
    SELECT m.id FROM public.matters m
    JOIN public.jobs j ON j.id = m.job_id
    WHERE j.posted_by = auth.uid() OR m.instructing_lawyer_id = auth.uid() OR m.responding_lawyer_id = auth.uid()
  ))
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'moderator'::app_role)
);

DROP POLICY IF EXISTS "Client bills manageable by poster and staff" ON public.client_bills;
CREATE POLICY "Client bills manageable by poster and staff"
ON public.client_bills
FOR ALL
USING (
  (job_id IN (SELECT id FROM public.jobs j WHERE j.posted_by = auth.uid()))
  OR has_role(auth.uid(), 'admin'::app_role)
)
WITH CHECK (
  (job_id IN (SELECT id FROM public.jobs j WHERE j.posted_by = auth.uid()))
  OR has_role(auth.uid(), 'admin'::app_role)
);

-- 4) Lawyer payouts (derived from client bill payments & fee splits)
CREATE TABLE IF NOT EXISTS public.lawyer_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NULL,
  matter_id uuid NULL,
  lawyer_id uuid NOT NULL,
  amount numeric NOT NULL,
  currency text NOT NULL DEFAULT 'usd',
  status text NOT NULL DEFAULT 'pending', -- pending | scheduled | paid | cancelled
  source_client_bill_id uuid NULL,
  notes text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz NULL
);

ALTER TABLE public.lawyer_payouts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Payouts viewable by target lawyer, poster, and staff" ON public.lawyer_payouts;
CREATE POLICY "Payouts viewable by target lawyer, poster, and staff"
ON public.lawyer_payouts
FOR SELECT
USING (
  (lawyer_id = auth.uid())
  OR (job_id IN (SELECT id FROM public.jobs j WHERE j.posted_by = auth.uid()))
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'moderator'::app_role)
);

DROP POLICY IF EXISTS "Payouts manageable by poster and staff" ON public.lawyer_payouts;
CREATE POLICY "Payouts manageable by poster and staff"
ON public.lawyer_payouts
FOR ALL
USING (
  (job_id IN (SELECT id FROM public.jobs j WHERE j.posted_by = auth.uid()))
  OR has_role(auth.uid(), 'admin'::app_role)
)
WITH CHECK (
  ((job_id IS NOT NULL) AND (job_id IN (SELECT id FROM public.jobs j WHERE j.posted_by = auth.uid())))
  OR has_role(auth.uid(), 'admin'::app_role)
);

-- 5) Retainer agreements (recurring fees on matters)
CREATE TABLE IF NOT EXISTS public.retainer_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id uuid NOT NULL,
  amount numeric NOT NULL,
  currency text NOT NULL DEFAULT 'usd',
  billing_interval text NOT NULL DEFAULT 'month', -- month | quarter | year
  next_charge_at timestamptz NULL,
  status text NOT NULL DEFAULT 'active', -- active | paused | cancelled | ended
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz NULL,
  notes text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.retainer_agreements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Retainers viewable by participants and staff" ON public.retainer_agreements;
CREATE POLICY "Retainers viewable by participants and staff"
ON public.retainer_agreements
FOR SELECT
USING (
  (matter_id IN (
    SELECT m.id FROM public.matters m
    JOIN public.jobs j ON j.id = m.job_id
    WHERE j.posted_by = auth.uid() OR m.instructing_lawyer_id = auth.uid() OR m.responding_lawyer_id = auth.uid()
  ))
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'moderator'::app_role)
);

DROP POLICY IF EXISTS "Retainers manageable by poster and staff" ON public.retainer_agreements;
CREATE POLICY "Retainers manageable by poster and staff"
ON public.retainer_agreements
FOR ALL
USING (
  (matter_id IN (
    SELECT m.id FROM public.matters m
    JOIN public.jobs j ON j.id = m.job_id
    WHERE j.posted_by = auth.uid()
  ))
  OR has_role(auth.uid(), 'admin'::app_role)
)
WITH CHECK (
  (matter_id IN (
    SELECT m.id FROM public.matters m
    JOIN public.jobs j ON j.id = m.job_id
    WHERE j.posted_by = auth.uid()
  ))
  OR has_role(auth.uid(), 'admin'::app_role)
);

-- 6) Milestone enhancements to support conditional release & disputes
ALTER TABLE public.milestones
  ADD COLUMN IF NOT EXISTS release_trigger text NOT NULL DEFAULT 'on_approval', -- on_approval | on_delivery | on_client_payment
  ADD COLUMN IF NOT EXISTS approved_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS approved_by uuid NULL,
  ADD COLUMN IF NOT EXISTS released_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS is_disputed boolean NOT NULL DEFAULT false;

-- Helpful indexes
CREATE INDEX IF NOT EXISTS idx_fee_split_rules_job ON public.fee_split_rules(job_id);
CREATE INDEX IF NOT EXISTS idx_client_bills_job ON public.client_bills(job_id);
CREATE INDEX IF NOT EXISTS idx_client_bills_matter ON public.client_bills(matter_id);
CREATE INDEX IF NOT EXISTS idx_payouts_lawyer ON public.lawyer_payouts(lawyer_id);
CREATE INDEX IF NOT EXISTS idx_payouts_job ON public.lawyer_payouts(job_id);
CREATE INDEX IF NOT EXISTS idx_retainer_agreements_matter ON public.retainer_agreements(matter_id);
