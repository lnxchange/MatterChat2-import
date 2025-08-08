-- 1) Core tables for Matter Change Requests
-- Create matter_change_requests table
CREATE TABLE IF NOT EXISTS public.matter_change_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id UUID NOT NULL REFERENCES public.matters(id) ON DELETE CASCADE,
  requested_by_user_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed','under_review','approved','rejected','implemented','cancelled')),
  change_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  review_notes TEXT,
  implemented_at TIMESTAMPTZ,
  implemented_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create matter_change_approvals table
CREATE TABLE IF NOT EXISTS public.matter_change_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.matter_change_requests(id) ON DELETE CASCADE,
  approver_user_id UUID NOT NULL,
  approver_role TEXT NOT NULL CHECK (approver_role IN ('job_poster','lawyer','admin')),
  decision TEXT NOT NULL CHECK (decision IN ('approved','rejected','revoked')),
  decided_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  comments TEXT,
  UNIQUE (request_id, approver_user_id)
);

-- Partial unique index to enforce one active PROPOSED request per matter
CREATE UNIQUE INDEX IF NOT EXISTS ux_mcr_one_proposed_per_matter
  ON public.matter_change_requests(matter_id)
  WHERE status = 'proposed';

-- 2) Extend matters and payment_milestones
-- Matters: add sow_version and billing fields
ALTER TABLE public.matters
  ADD COLUMN IF NOT EXISTS sow_version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS billing_type TEXT,
  ADD COLUMN IF NOT EXISTS hourly_rate NUMERIC,
  ADD COLUMN IF NOT EXISTS payment_terms TEXT;

-- Payment milestones: add sow_version and parent_change_request_id for provenance
ALTER TABLE public.payment_milestones
  ADD COLUMN IF NOT EXISTS sow_version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS parent_change_request_id UUID;

-- FK to link provenance, nullable by design
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.payment_milestones'::regclass
      AND conname = 'payment_milestones_parent_change_request_id_fkey'
  ) THEN
    ALTER TABLE public.payment_milestones
      ADD CONSTRAINT payment_milestones_parent_change_request_id_fkey
      FOREIGN KEY (parent_change_request_id)
      REFERENCES public.matter_change_requests(id)
      ON DELETE SET NULL;
  END IF;
END $$;

-- Helpful indexes
CREATE INDEX IF NOT EXISTS idx_payment_milestones_matter_id ON public.payment_milestones(matter_id);
CREATE INDEX IF NOT EXISTS idx_payment_milestones_parent_mcr ON public.payment_milestones(parent_change_request_id);

-- 3) RLS Policies
-- Enable RLS
ALTER TABLE public.matter_change_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matter_change_approvals ENABLE ROW LEVEL SECURITY;

-- Participants predicate helper (poster or primary lawyer)
-- SELECT policy for matter_change_requests
DO $$ BEGIN
  BEGIN
    CREATE POLICY "Participants can view matter change requests"
    ON public.matter_change_requests
    FOR SELECT
    USING (
      has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role) OR
      auth.uid() IN (
        SELECT j.posted_by
        FROM public.jobs j
        JOIN public.matters m ON m.job_id = j.id
        WHERE m.id = matter_change_requests.matter_id
      ) OR auth.uid() IN (
        SELECT COALESCE(m.responding_lawyer_id, m.instructing_lawyer_id)
        FROM public.matters m
        WHERE m.id = matter_change_requests.matter_id
      )
    );
  EXCEPTION WHEN duplicate_object THEN NULL; END;

  BEGIN
    CREATE POLICY "Participants can create matter change requests"
    ON public.matter_change_requests
    FOR INSERT
    WITH CHECK (
      requested_by_user_id = auth.uid() AND (
        has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role) OR
        auth.uid() IN (
          SELECT j.posted_by
          FROM public.jobs j
          JOIN public.matters m ON m.job_id = j.id
          WHERE m.id = matter_change_requests.matter_id
        ) OR auth.uid() IN (
          SELECT COALESCE(m.responding_lawyer_id, m.instructing_lawyer_id)
          FROM public.matters m
          WHERE m.id = matter_change_requests.matter_id
        )
      )
    );
  EXCEPTION WHEN duplicate_object THEN NULL; END;

  BEGIN
    CREATE POLICY "Admins and moderators can update matter change requests"
    ON public.matter_change_requests
    FOR UPDATE
    USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
    WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));
  EXCEPTION WHEN duplicate_object THEN NULL; END;
END $$;

-- Policies for matter_change_approvals
DO $$ BEGIN
  BEGIN
    CREATE POLICY "Participants can view matter change approvals"
    ON public.matter_change_approvals
    FOR SELECT
    USING (
      has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role) OR
      auth.uid() IN (
        SELECT j.posted_by
        FROM public.jobs j
        JOIN public.matters m ON m.job_id = j.id
        JOIN public.matter_change_requests r ON r.matter_id = m.id
        WHERE r.id = matter_change_approvals.request_id
      ) OR auth.uid() IN (
        SELECT COALESCE(m.responding_lawyer_id, m.instructing_lawyer_id)
        FROM public.matters m
        JOIN public.matter_change_requests r ON r.matter_id = m.id
        WHERE r.id = matter_change_approvals.request_id
      )
    );
  EXCEPTION WHEN duplicate_object THEN NULL; END;

  BEGIN
    CREATE POLICY "Participants can create approvals for their requests"
    ON public.matter_change_approvals
    FOR INSERT
    WITH CHECK (
      approver_user_id = auth.uid() AND (
        has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role) OR
        auth.uid() IN (
          SELECT j.posted_by
          FROM public.jobs j
          JOIN public.matters m ON m.job_id = j.id
          JOIN public.matter_change_requests r ON r.matter_id = m.id
          WHERE r.id = matter_change_approvals.request_id
        ) OR auth.uid() IN (
          SELECT COALESCE(m.responding_lawyer_id, m.instructing_lawyer_id)
          FROM public.matters m
          JOIN public.matter_change_requests r ON r.matter_id = m.id
          WHERE r.id = matter_change_approvals.request_id
        )
      )
    );
  EXCEPTION WHEN duplicate_object THEN NULL; END;

  BEGIN
    CREATE POLICY "Admins and moderators can update approvals"
    ON public.matter_change_approvals
    FOR UPDATE
    USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
    WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));
  EXCEPTION WHEN duplicate_object THEN NULL; END;
END $$;

-- Optional but recommended: Notifications RLS (idempotent)
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  BEGIN
    CREATE POLICY "Users can view their own notifications"
    ON public.notifications
    FOR SELECT
    USING (user_id = auth.uid());
  EXCEPTION WHEN duplicate_object THEN NULL; END;

  BEGIN
    CREATE POLICY "Users can insert their own notifications"
    ON public.notifications
    FOR INSERT
    WITH CHECK (user_id = auth.uid());
  EXCEPTION WHEN duplicate_object THEN NULL; END;
END $$;

-- 4) Secure function to implement a change request comprehensively
CREATE OR REPLACE FUNCTION public.implement_change_request(p_request_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_request RECORD;
  v_matter RECORD;
  v_job RECORD;
  v_new_sow INTEGER;
  v_poster_user UUID;
  v_lawyer_user UUID;
  v_approvals_count INTEGER;
  v_insert JSONB;
  v_update JSONB;
  v_delete JSONB;
  v_matter_updates JSONB;
  v_row JSONB;
  v_id UUID;
BEGIN
  -- Load request and matter
  SELECT mcr.*, m.*
  INTO v_request, v_matter
  FROM public.matter_change_requests mcr
  JOIN public.matters m ON m.id = mcr.matter_id
  WHERE mcr.id = p_request_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Change request not found: %', p_request_id;
  END IF;

  -- Validate approved status
  IF v_request.status <> 'approved' THEN
    RAISE EXCEPTION 'Change request % must be approved before implementation (status=%)', p_request_id, v_request.status;
  END IF;

  -- Identify parties
  SELECT j.* INTO v_job FROM public.jobs j WHERE j.id = v_matter.job_id;
  v_poster_user := v_job.posted_by;
  v_lawyer_user := COALESCE(v_matter.responding_lawyer_id, v_matter.instructing_lawyer_id);

  -- Ensure dual approval
  SELECT COUNT(DISTINCT a.approver_user_id) INTO v_approvals_count
  FROM public.matter_change_approvals a
  WHERE a.request_id = p_request_id
    AND a.decision = 'approved'
    AND a.approver_user_id IN (v_poster_user, v_lawyer_user);

  IF v_approvals_count < 2 THEN
    RAISE EXCEPTION 'Dual approval not satisfied for request %', p_request_id;
  END IF;

  -- Increment SOW version and apply matter-level updates
  v_new_sow := COALESCE(v_matter.sow_version, 1) + 1;
  v_matter_updates := COALESCE(v_request.change_payload->'matter_updates', '{}'::jsonb);

  UPDATE public.matters
  SET sow_version = v_new_sow,
      billing_type = COALESCE((v_matter_updates->>'billing_type')::text, billing_type),
      hourly_rate = COALESCE((v_matter_updates->>'hourly_rate')::numeric, hourly_rate),
      payment_terms = COALESCE((v_matter_updates->>'payment_terms')::text, payment_terms),
      updated_at = now()
  WHERE id = v_matter.id;

  -- Milestone operations
  v_insert := COALESCE(v_request.change_payload->'milestones'->'insert', '[]'::jsonb);
  v_update := COALESCE(v_request.change_payload->'milestones'->'update', '[]'::jsonb);
  v_delete := COALESCE(v_request.change_payload->'milestones'->'delete', '[]'::jsonb);

  -- INSERT new milestones with provenance and new sow_version
  FOR v_row IN SELECT jsonb_array_elements(v_insert) LOOP
    INSERT INTO public.payment_milestones (
      matter_id, amount, due_date, description, milestone_type, status, sow_version, parent_change_request_id, created_at, updated_at
    ) VALUES (
      v_matter.id,
      (v_row->>'amount')::numeric,
      (v_row->>'due_date')::date,
      NULLIF(v_row->>'description',''),
      COALESCE(v_row->>'milestone_type','deliverable'),
      COALESCE(v_row->>'status','pending'),
      v_new_sow,
      p_request_id,
      now(),
      now()
    );
  END LOOP;

  -- UPDATE existing milestones (also bump to new sow_version)
  FOR v_row IN SELECT jsonb_array_elements(v_update) LOOP
    v_id := NULLIF(v_row->>'id','')::uuid;
    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Missing id for milestone update in request %', p_request_id;
    END IF;

    UPDATE public.payment_milestones
    SET amount = COALESCE((v_row->>'amount')::numeric, amount),
        due_date = COALESCE((v_row->>'due_date')::date, due_date),
        description = COALESCE(NULLIF(v_row->>'description',''), description),
        milestone_type = COALESCE(v_row->>'milestone_type', milestone_type),
        status = COALESCE(v_row->>'status', status),
        sow_version = v_new_sow,
        updated_at = now()
    WHERE id = v_id AND matter_id = v_matter.id;
  END LOOP;

  -- DELETE operations: soft-cancel to preserve auditability
  FOR v_row IN SELECT jsonb_array_elements(v_delete) LOOP
    -- allow either {"id": "..."} objects or raw UUID strings in array
    v_id := COALESCE(NULLIF(v_row->>'id','')::uuid, v_row::uuid);

    UPDATE public.payment_milestones
    SET status = 'cancelled',
        sow_version = v_new_sow,
        updated_at = now()
    WHERE id = v_id AND matter_id = v_matter.id;
  END LOOP;

  -- Mark request implemented
  UPDATE public.matter_change_requests
  SET status = 'implemented',
      implemented_at = now(),
      implemented_by = auth.uid(),
      updated_at = now()
  WHERE id = p_request_id;

  -- Security log
  PERFORM public.log_security_event(
    auth.uid(),
    'matter_change_applied',
    jsonb_build_object(
      'request_id', p_request_id,
      'matter_id', v_matter.id,
      'new_sow_version', v_new_sow
    ),
    NULL,
    NULL,
    NULL,
    20
  );

  RETURN p_request_id;
END;
$$;
