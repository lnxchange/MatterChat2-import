-- Phase 1: Data model and enforcement for billing flows
-- 1) Extend matter_milestones for assignment, completion, and approval tracking
ALTER TABLE public.matter_milestones
  ADD COLUMN IF NOT EXISTS assigned_to uuid,
  ADD COLUMN IF NOT EXISTS completed_by uuid,
  ADD COLUMN IF NOT EXISTS completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS completion_notes text,
  ADD COLUMN IF NOT EXISTS approved_by uuid,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS approval_notes text,
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'pending';

-- 2) Extend timesheet and entries for approvals
ALTER TABLE public.timesheets
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS approved_by uuid,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz;

ALTER TABLE public.timesheet_entries
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'logged',
  ADD COLUMN IF NOT EXISTS approved_by uuid,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS approved_rate numeric,
  ADD COLUMN IF NOT EXISTS approved_amount numeric;

-- 3) Create client_bill_items to link bills to either timesheet entries or milestones
CREATE TABLE IF NOT EXISTS public.client_bill_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_bill_id uuid NOT NULL REFERENCES public.client_bills(id) ON DELETE CASCADE,
  item_type text NOT NULL CHECK (item_type IN ('timesheet_entry','milestone')),
  timesheet_entry_id uuid NULL REFERENCES public.timesheet_entries(id) ON DELETE RESTRICT,
  milestone_id uuid NULL REFERENCES public.matter_milestones(id) ON DELETE RESTRICT,
  description text,
  quantity numeric DEFAULT 1,
  unit_amount numeric,
  amount numeric,
  currency text NOT NULL DEFAULT 'usd',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cbi_exactly_one_item CHECK (
    (timesheet_entry_id IS NOT NULL AND milestone_id IS NULL) OR
    (timesheet_entry_id IS NULL AND milestone_id IS NOT NULL)
  ),
  CONSTRAINT cbi_item_type_matches CHECK (
    (timesheet_entry_id IS NOT NULL AND item_type = 'timesheet_entry') OR
    (milestone_id IS NOT NULL AND item_type = 'milestone')
  )
);

-- Unique protections to avoid duplicate linking
CREATE UNIQUE INDEX IF NOT EXISTS uniq_bill_item_timesheet
  ON public.client_bill_items (client_bill_id, timesheet_entry_id)
  WHERE timesheet_entry_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uniq_bill_item_milestone
  ON public.client_bill_items (client_bill_id, milestone_id)
  WHERE milestone_id IS NOT NULL;

-- Helpful unique to avoid duplicate payouts per bill+lawyer
CREATE UNIQUE INDEX IF NOT EXISTS uniq_payout_per_bill_lawyer
  ON public.lawyer_payouts (source_client_bill_id, lawyer_id)
  WHERE source_client_bill_id IS NOT NULL;

-- 4) Touch-updated_at utility for tables that have updated_at
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_touch_updated_at_cbi ON public.client_bill_items;
CREATE TRIGGER trg_touch_updated_at_cbi
BEFORE UPDATE ON public.client_bill_items
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 5) Triggers to enforce flows
-- 5a) When a timesheet is approved, lock in entries and mark approved
CREATE OR REPLACE FUNCTION public.approve_timesheet_entries()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = 'public'
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.status = 'approved' AND COALESCE(OLD.status,'') <> 'approved' THEN
    UPDATE public.timesheet_entries
      SET status = 'approved',
          approved_rate = COALESCE(rate, 0),
          approved_amount = COALESCE(amount, 0),
          approved_by = auth.uid(),
          approved_at = now()
    WHERE timesheet_id = NEW.id;

    IF NEW.approved_by IS NULL THEN
      NEW.approved_by = auth.uid();
    END IF;
    IF NEW.approved_at IS NULL THEN
      NEW.approved_at = now();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS timesheets_after_approval ON public.timesheets;
CREATE TRIGGER timesheets_after_approval
BEFORE UPDATE ON public.timesheets
FOR EACH ROW EXECUTE FUNCTION public.approve_timesheet_entries();

-- 5b) Prevent updating approved timesheet entries (immutability)
CREATE OR REPLACE FUNCTION public.prevent_update_to_approved_timesheet_entries()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = 'public'
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND COALESCE(OLD.status,'') = 'approved' THEN
    RAISE EXCEPTION 'Approved timesheet entries are locked and cannot be modified.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lock_approved_timesheet_entries ON public.timesheet_entries;
CREATE TRIGGER trg_lock_approved_timesheet_entries
BEFORE UPDATE ON public.timesheet_entries
FOR EACH ROW EXECUTE FUNCTION public.prevent_update_to_approved_timesheet_entries();

-- 5c) Milestone status bookkeeping
CREATE OR REPLACE FUNCTION public.handle_milestone_status_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = 'public'
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.status = 'approved' AND COALESCE(OLD.status,'') <> 'approved' THEN
      IF NEW.approved_at IS NULL THEN NEW.approved_at = now(); END IF;
      IF NEW.approved_by IS NULL THEN NEW.approved_by = auth.uid(); END IF;
    ELSIF NEW.status = 'completed_pending_approval' AND COALESCE(OLD.status,'') <> 'completed_pending_approval' THEN
      IF NEW.completed_at IS NULL THEN NEW.completed_at = now(); END IF;
      IF NEW.completed_by IS NULL THEN NEW.completed_by = auth.uid(); END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS matter_milestones_status_updates ON public.matter_milestones;
CREATE TRIGGER matter_milestones_status_updates
BEFORE UPDATE ON public.matter_milestones
FOR EACH ROW EXECUTE FUNCTION public.handle_milestone_status_updates();

-- 5d) Do not allow payout to be marked paid unless bill is paid
CREATE OR REPLACE FUNCTION public.enforce_payout_paid_requires_bill_paid()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = 'public'
AS $$
DECLARE
  bill_status text;
BEGIN
  IF NEW.status = 'paid' OR NEW.paid_at IS NOT NULL THEN
    IF NEW.source_client_bill_id IS NOT NULL THEN
      SELECT status INTO bill_status FROM public.client_bills WHERE id = NEW.source_client_bill_id;
      IF bill_status IS NULL OR bill_status <> 'paid' THEN
        RAISE EXCEPTION 'Cannot mark payout paid before the associated client bill is paid.';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_payout_paid_requires_bill_paid ON public.lawyer_payouts;
CREATE TRIGGER trg_enforce_payout_paid_requires_bill_paid
BEFORE UPDATE ON public.lawyer_payouts
FOR EACH ROW EXECUTE FUNCTION public.enforce_payout_paid_requires_bill_paid();

-- 5e) Do not allow client bill to be marked paid unless all items are approved
CREATE OR REPLACE FUNCTION public.enforce_bill_paid_requires_approved_items()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = 'public'
AS $$
DECLARE
  not_approved_count int;
BEGIN
  IF NEW.status = 'paid' OR NEW.paid_at IS NOT NULL THEN
    -- Timesheet entries must be approved
    SELECT COUNT(*) INTO not_approved_count
    FROM public.client_bill_items cbi
    JOIN public.timesheet_entries te ON te.id = cbi.timesheet_entry_id
    WHERE cbi.client_bill_id = NEW.id
      AND cbi.timesheet_entry_id IS NOT NULL
      AND COALESCE(te.status,'') <> 'approved';

    IF not_approved_count > 0 THEN
      RAISE EXCEPTION 'Client bill contains unapproved timesheet entries (%).', not_approved_count;
    END IF;

    -- Milestones must be approved
    SELECT COUNT(*) INTO not_approved_count
    FROM public.client_bill_items cbi
    JOIN public.matter_milestones mm ON mm.id = cbi.milestone_id
    WHERE cbi.client_bill_id = NEW.id
      AND cbi.milestone_id IS NOT NULL
      AND COALESCE(mm.status,'') <> 'approved';

    IF not_approved_count > 0 THEN
      RAISE EXCEPTION 'Client bill contains unapproved milestones (%).', not_approved_count;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_bill_paid_requires_approved_items ON public.client_bills;
CREATE TRIGGER trg_enforce_bill_paid_requires_approved_items
BEFORE UPDATE ON public.client_bills
FOR EACH ROW EXECUTE FUNCTION public.enforce_bill_paid_requires_approved_items();

-- 6) RLS for client_bill_items
ALTER TABLE public.client_bill_items ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  -- Manage (ALL) by poster and staff
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'client_bill_items' AND policyname = 'Client bill items manageable by poster and staff'
  ) THEN
    CREATE POLICY "Client bill items manageable by poster and staff"
    ON public.client_bill_items
    FOR ALL
    USING (
      (client_bill_id IN (
        SELECT cb.id FROM public.client_bills cb
        JOIN public.jobs j ON j.id = cb.job_id
        WHERE j.posted_by = auth.uid()
      )) OR has_role(auth.uid(), 'admin'::app_role)
    )
    WITH CHECK (
      (client_bill_id IN (
        SELECT cb.id FROM public.client_bills cb
        JOIN public.jobs j ON j.id = cb.job_id
        WHERE j.posted_by = auth.uid()
      )) OR has_role(auth.uid(), 'admin'::app_role)
    );
  END IF;

  -- Viewable by poster, participants, and staff
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'client_bill_items' AND policyname = 'Client bill items viewable by poster, participants, and staff'
  ) THEN
    CREATE POLICY "Client bill items viewable by poster, participants, and staff"
    ON public.client_bill_items
    FOR SELECT
    USING (
      (client_bill_id IN (
        SELECT cb.id FROM public.client_bills cb
        JOIN public.jobs j ON j.id = cb.job_id
        WHERE j.posted_by = auth.uid()
      ))
      OR (client_bill_id IN (
        SELECT cb.id FROM public.client_bills cb
        JOIN public.matters m ON m.id = cb.matter_id
        JOIN public.jobs j ON j.id = m.job_id
        WHERE j.posted_by = auth.uid()
           OR m.instructing_lawyer_id = auth.uid()
           OR m.responding_lawyer_id = auth.uid()
      ))
      OR has_role(auth.uid(), 'admin'::app_role)
      OR has_role(auth.uid(), 'moderator'::app_role)
    );
  END IF;
END $$;
