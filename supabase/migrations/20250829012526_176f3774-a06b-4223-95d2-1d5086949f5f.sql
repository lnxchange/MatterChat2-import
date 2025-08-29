-- Comprehensive fix for Accept As-Is functionality
-- This creates a direct job→matter conversion path and fixes RLS issues

-- 1. Fix negotiation_threads RLS policies
DROP POLICY IF EXISTS "Participants can view negotiation_threads" ON public.negotiation_threads;
DROP POLICY IF EXISTS "Participants can insert negotiation_threads" ON public.negotiation_threads;
DROP POLICY IF EXISTS "Participants can update negotiation_threads" ON public.negotiation_threads;

-- Create proper RLS policies for negotiation_threads
CREATE POLICY "Job poster and responding lawyer can view negotiation_threads"
  ON public.negotiation_threads
  FOR SELECT
  USING (
    job_id IN (
      SELECT j.id FROM public.jobs j WHERE j.posted_by = auth.uid()
    )
    OR public.convert_profile_id_to_auth_id(lawyer_id) = auth.uid()
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'moderator'::app_role)
  );

CREATE POLICY "Job poster and responding lawyer can insert negotiation_threads"
  ON public.negotiation_threads
  FOR INSERT
  WITH CHECK (
    job_id IN (
      SELECT j.id FROM public.jobs j WHERE j.posted_by = auth.uid()
    )
    OR public.convert_profile_id_to_auth_id(lawyer_id) = auth.uid()
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'moderator'::app_role)
  );

CREATE POLICY "Job poster and responding lawyer can update negotiation_threads"
  ON public.negotiation_threads
  FOR UPDATE
  USING (
    job_id IN (
      SELECT j.id FROM public.jobs j WHERE j.posted_by = auth.uid()
    )
    OR public.convert_profile_id_to_auth_id(lawyer_id) = auth.uid()
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'moderator'::app_role)
  )
  WITH CHECK (
    job_id IN (
      SELECT j.id FROM public.jobs j WHERE j.posted_by = auth.uid()
    )
    OR public.convert_profile_id_to_auth_id(lawyer_id) = auth.uid()
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'moderator'::app_role)
  );

-- 2. Add normalization trigger for negotiation_threads.lawyer_id
CREATE OR REPLACE FUNCTION public.trg_normalize_negotiation_threads_lawyer_id()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF NEW.lawyer_id IS NOT NULL THEN
    NEW.lawyer_id := public.convert_profile_id_to_auth_id(NEW.lawyer_id);
    IF NEW.lawyer_id IS NULL OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id = NEW.lawyer_id) THEN
      RAISE EXCEPTION 'Invalid lawyer_id: must resolve to an auth.users ID';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_normalize_negotiation_threads_lawyer_id_before_insert ON public.negotiation_threads;
CREATE TRIGGER trg_normalize_negotiation_threads_lawyer_id_before_insert
  BEFORE INSERT ON public.negotiation_threads
  FOR EACH ROW EXECUTE FUNCTION public.trg_normalize_negotiation_threads_lawyer_id();

DROP TRIGGER IF EXISTS trg_normalize_negotiation_threads_lawyer_id_before_update ON public.negotiation_threads;
CREATE TRIGGER trg_normalize_negotiation_threads_lawyer_id_before_update
  BEFORE UPDATE ON public.negotiation_threads
  FOR EACH ROW EXECUTE FUNCTION public.trg_normalize_negotiation_threads_lawyer_id();

-- 3. Create comprehensive Accept As-Is RPC function
CREATE OR REPLACE FUNCTION public.accept_job_as_is(
  p_job_id uuid,
  p_lawyer_profile_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_job public.jobs%rowtype;
  v_lawyer_user_id uuid;
  v_poster_profile_id uuid;
  v_response_id uuid;
  v_matter_id uuid;
  v_existing_response uuid;
BEGIN
  -- 1. Load and validate job
  SELECT * INTO v_job FROM public.jobs WHERE id = p_job_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Job not found: %', p_job_id;
  END IF;

  -- 2. Get lawyer's user_id and validate
  SELECT user_id INTO v_lawyer_user_id FROM public.profiles WHERE id = p_lawyer_profile_id;
  IF v_lawyer_user_id IS NULL THEN
    RAISE EXCEPTION 'Lawyer profile not found: %', p_lawyer_profile_id;
  END IF;

  -- 3. Authorization: caller must be the responding lawyer
  IF v_lawyer_user_id != auth.uid() THEN
    RAISE EXCEPTION 'Not authorized: only the responding lawyer can accept as-is';
  END IF;

  -- 4. Prevent double-processing
  IF v_job.job_status::text = 'completed' OR v_job.matter_id IS NOT NULL THEN
    RAISE EXCEPTION 'Job already completed or linked to matter';
  END IF;

  -- 5. Check for existing active response
  SELECT id INTO v_existing_response 
  FROM public.job_responses 
  WHERE job_id = p_job_id 
    AND public.convert_profile_id_to_auth_id(lawyer_id) = v_lawyer_user_id
    AND COALESCE(is_active, true) = true
    AND status IN ('submitted', 'under_review')
  LIMIT 1;

  -- 6. Create or update acceptance response
  IF v_existing_response IS NOT NULL THEN
    -- Update existing response to acceptance
    UPDATE public.job_responses
    SET status = 'accepted',
        was_accepted_as_is = true,
        response_type = 'acceptance',
        updated_at = now()
    WHERE id = v_existing_response;
    v_response_id := v_existing_response;
  ELSE
    -- Create new acceptance response
    INSERT INTO public.job_responses (
      job_id,
      lawyer_id,
      status,
      was_accepted_as_is,
      response_type,
      payment_type,
      proposed_rate,
      fixed_price_amount,
      estimated_hours,
      payment_terms
    ) VALUES (
      p_job_id,
      v_lawyer_user_id, -- Will be normalized by trigger
      'accepted',
      true,
      'acceptance',
      COALESCE(v_job.payment_type, 'open_to_offer'),
      v_job.hourly_rate,
      v_job.fixed_budget,
      v_job.estimated_hours,
      v_job.payment_terms
    ) RETURNING id INTO v_response_id;
  END IF;

  -- 7. Reject other active responses for this job
  UPDATE public.job_responses
  SET status = 'rejected',
      is_active = false,
      updated_at = now()
  WHERE job_id = p_job_id
    AND id != v_response_id
    AND COALESCE(is_active, true) = true;

  -- 8. Handle negotiation threads
  INSERT INTO public.negotiation_threads (
    job_id,
    lawyer_id,
    current_active_response_id,
    thread_status,
    whose_turn,
    updated_at
  ) VALUES (
    p_job_id,
    v_lawyer_user_id, -- Will be normalized by trigger
    v_response_id,
    'accepted',
    'job_poster',
    now()
  ) ON CONFLICT (job_id, lawyer_id) 
  DO UPDATE SET
    current_active_response_id = EXCLUDED.current_active_response_id,
    thread_status = 'accepted',
    updated_at = now();

  -- Reject other negotiation threads for this job
  UPDATE public.negotiation_threads
  SET thread_status = 'rejected',
      updated_at = now()
  WHERE job_id = p_job_id
    AND lawyer_id != v_lawyer_user_id;

  -- 9. Get poster profile id
  SELECT id INTO v_poster_profile_id FROM public.profiles WHERE user_id = v_job.posted_by;

  -- 10. Create matter directly
  INSERT INTO public.matters (
    job_id,
    title,
    description,
    poster_profile_id,
    instructing_lawyer_id,
    responding_lawyer_id,
    accepted_response_id,
    start_date,
    status,
    last_activity_at
  ) VALUES (
    p_job_id,
    v_job.job_title,
    v_job.job_description,
    v_poster_profile_id,
    v_job.posted_by,
    v_lawyer_user_id,
    v_response_id,
    now()::date,
    'active',
    now()
  ) RETURNING id INTO v_matter_id;

  -- 11. Add lawyer as lead participant
  INSERT INTO public.matter_participants (
    matter_id,
    lawyer_profile_id,
    role,
    joined_via_job_id
  ) VALUES (
    v_matter_id,
    p_lawyer_profile_id,
    'lead_lawyer',
    p_job_id
  );

  -- 12. Mark job as completed and link matter
  UPDATE public.jobs
  SET job_status = 'completed'::job_status,
      matter_id = v_matter_id,
      updated_at = now()
  WHERE id = p_job_id;

  -- 13. Send notification to lawyer
  INSERT INTO public.notifications (
    user_id,
    title,
    content,
    type,
    related_id
  ) VALUES (
    p_lawyer_profile_id, -- notifications.user_id expects profile_id in this schema
    'Job Accepted',
    format('You successfully accepted "%s". The matter is now active.', v_job.job_title),
    'response_accepted',
    v_matter_id
  );

  RETURN v_matter_id;
END;
$function$;