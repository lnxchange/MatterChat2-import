-- Add notifications to other active responders when a job is accepted
CREATE OR REPLACE FUNCTION notify_other_responders_on_acceptance(p_job_id uuid, p_accepted_lawyer_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_job_title text;
  v_other_lawyer_id uuid;
BEGIN
  -- Get job title
  SELECT job_title INTO v_job_title FROM jobs WHERE id = p_job_id;
  
  -- Notify other active responders that this job has been accepted
  FOR v_other_lawyer_id IN 
    SELECT DISTINCT lawyer_id 
    FROM job_responses 
    WHERE job_id = p_job_id 
      AND lawyer_id != p_accepted_lawyer_id
      AND COALESCE(is_active, true) = true
      AND status IN ('submitted', 'under_review')
  LOOP
    -- Convert user_id to profile_id for notifications
    INSERT INTO notifications (
      user_id,
      title,
      content,
      type,
      related_id
    ) 
    SELECT 
      p.id,
      'Job Opportunity Filled',
      format('The job "%s" has been filled by another lawyer. Your negotiation has been closed.', v_job_title),
      'job_filled',
      p_job_id
    FROM profiles p
    WHERE p.user_id = v_other_lawyer_id;
  END LOOP;
END;
$$;

-- Update accept_job_as_is to notify other responders
CREATE OR REPLACE FUNCTION public.accept_job_as_is(p_job_id uuid, p_lawyer_profile_id uuid)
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

  -- 14. NEW: Notify other active responders that job has been filled
  PERFORM notify_other_responders_on_acceptance(p_job_id, v_lawyer_user_id);

  RETURN v_matter_id;
END;
$function$;

-- Update finalize_job_acceptance to also notify other responders  
CREATE OR REPLACE FUNCTION public.finalize_job_acceptance(p_response_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_response public.job_responses%rowtype;
  v_job public.jobs%rowtype;
  v_poster_profile_id uuid;
  v_lawyer_user_id uuid;
  v_existing_matter uuid;
  v_new_matter_id uuid;
BEGIN
  -- Load response and job
  SELECT * INTO v_response FROM public.job_responses WHERE id = p_response_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Job response not found: %', p_response_id;
  END IF;

  SELECT * INTO v_job FROM public.jobs WHERE id = v_response.job_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Associated job not found for response: %', p_response_id;
  END IF;

  -- Authorization: caller must be poster or the responding lawyer
  IF NOT (
    v_job.posted_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid() AND p.id = v_response.lawyer_id
    )
  ) THEN
    RAISE EXCEPTION 'Not authorized to finalize acceptance for this job/response';
  END IF;

  -- Idempotency: if already completed or linked to a matter, return existing
  IF v_job.matter_id IS NOT NULL OR v_job.job_status::text = 'completed' THEN
    RETURN COALESCE(v_job.matter_id, NULL);
  END IF;

  -- Mark this response accepted and normalized
  UPDATE public.job_responses
  SET status = 'accepted',
      was_accepted_as_is = COALESCE(was_accepted_as_is, true),
      response_type = COALESCE(response_type, 'acceptance')
  WHERE id = p_response_id;

  -- Reject other active responses for this job
  UPDATE public.job_responses
  SET status = 'rejected',
      is_active = false
  WHERE job_id = v_job.id
    AND id <> p_response_id
    AND COALESCE(is_active, true) = true;

  -- Update negotiation thread statuses
  UPDATE public.negotiation_threads
  SET thread_status = 'accepted',
      current_active_response_id = p_response_id,
      updated_at = now()
  WHERE job_id = v_job.id
    AND lawyer_id = v_response.lawyer_id;

  UPDATE public.negotiation_threads
  SET thread_status = 'rejected',
      updated_at = now()
  WHERE job_id = v_job.id
    AND lawyer_id <> v_response.lawyer_id;

  -- Load poster profile id and lawyer's user id
  SELECT id INTO v_poster_profile_id FROM public.profiles WHERE user_id = v_job.posted_by;
  SELECT user_id INTO v_lawyer_user_id FROM public.profiles WHERE id = v_response.lawyer_id;

  -- If job already linked to a matter, add participant; else create matter
  IF v_job.matter_id IS NOT NULL THEN
    v_existing_matter := v_job.matter_id;

    INSERT INTO public.matter_participants (matter_id, lawyer_profile_id, role, joined_via_job_id)
    VALUES (v_existing_matter, v_response.lawyer_id, 'contributing_lawyer', v_job.id)
    ON CONFLICT DO NOTHING;

    -- Ensure job is marked completed
    UPDATE public.jobs
    SET job_status = 'completed'::job_status
    WHERE id = v_job.id;

    -- Notify the lawyer (notifications.user_id stores profile id in this schema)
    INSERT INTO public.notifications (user_id, title, content, type, related_id)
    VALUES (
      v_response.lawyer_id,
      'Response Accepted',
      format('Your response to "%s" has been accepted. The matter is now active.', v_job.job_title),
      'response_accepted',
      v_existing_matter
    );

    -- NEW: Notify other active responders that job has been filled
    PERFORM notify_other_responders_on_acceptance(v_job.id, v_response.lawyer_id);

    RETURN v_existing_matter;
  ELSE
    -- Create the matter
    INSERT INTO public.matters (
      job_id, title, description, poster_profile_id,
      instructing_lawyer_id, responding_lawyer_id,
      accepted_response_id, start_date, status, last_activity_at
    )
    VALUES (
      v_job.id,
      v_job.job_title,
      v_job.job_description,
      v_poster_profile_id,
      v_job.posted_by,
      v_lawyer_user_id,
      p_response_id,
      now()::date,
      'active',
      now()
    )
    RETURNING id INTO v_new_matter_id;

    -- Add accepting lawyer as lead participant
    INSERT INTO public.matter_participants (matter_id, lawyer_profile_id, role, joined_via_job_id)
    VALUES (v_new_matter_id, v_response.lawyer_id, 'lead_lawyer', v_job.id);

    -- Mark job completed and link the new matter
    UPDATE public.jobs
    SET job_status = 'completed'::job_status,
        matter_id = v_new_matter_id
    WHERE id = v_job.id;

    -- Notify the lawyer (notifications.user_id stores profile id in this schema)
    INSERT INTO public.notifications (user_id, title, content, type, related_id)
    VALUES (
      v_response.lawyer_id,
      'Response Accepted',
      format('Your response to "%s" has been accepted. The matter is now active.', v_job.job_title),
      'response_accepted',
      v_new_matter_id
    );

    -- NEW: Notify other active responders that job has been filled
    PERFORM notify_other_responders_on_acceptance(v_job.id, v_response.lawyer_id);

    RETURN v_new_matter_id;
  END IF;
END;
$function$;