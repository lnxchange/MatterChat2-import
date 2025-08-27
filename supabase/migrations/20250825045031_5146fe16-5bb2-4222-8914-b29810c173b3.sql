
-- Create an atomic, privileged acceptance finalizer
CREATE OR REPLACE FUNCTION public.finalize_job_acceptance(p_response_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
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

    RETURN v_new_matter_id;
  END IF;
END;
$$;

-- Make it callable from the frontend
GRANT EXECUTE ON FUNCTION public.finalize_job_acceptance(uuid) TO authenticated;
