-- Fix notification and negotiation system

-- 1. Harden notifications RLS policies
DROP POLICY IF EXISTS "Users can view their notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update their notifications" ON public.notifications;

CREATE POLICY "Users can view their notifications" ON public.notifications
FOR SELECT USING (
  user_id = auth.uid() OR 
  user_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
);

CREATE POLICY "Users can update their notifications" ON public.notifications  
FOR UPDATE USING (
  user_id = auth.uid() OR
  user_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
);

-- 2. Create notification trigger for job invitations
CREATE OR REPLACE FUNCTION public.notify_job_invitation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_job_title text;
  v_job_id uuid;
BEGIN
  -- Only process actual invitations with a member_id
  IF NEW.member_id IS NULL OR NEW.distribution_method != 'invitation' THEN
    RETURN NEW;
  END IF;

  -- Get job details
  SELECT job_title, id INTO v_job_title, v_job_id
  FROM public.jobs 
  WHERE id = NEW.job_id;

  -- Insert notification using profile ID (member_id is profile id)
  INSERT INTO public.notifications (
    user_id,
    title,
    content,
    type,
    related_id
  ) VALUES (
    NEW.member_id,
    'New Job Invitation',
    format('You have been invited to review a new job opportunity: "%s"', v_job_title),
    'job_opportunity',
    v_job_id
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tg_notify_job_invitation ON public.job_distributions;
CREATE TRIGGER tg_notify_job_invitation
  AFTER INSERT ON public.job_distributions
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_job_invitation();

-- 3. Create atomic RPC for initial job responses
CREATE OR REPLACE FUNCTION public.submit_initial_response(
  p_job_id uuid,
  p_payment_type text,
  p_proposed_rate numeric DEFAULT NULL,
  p_fixed_price_amount numeric DEFAULT NULL,
  p_payment_terms text DEFAULT NULL,
  p_estimated_hours integer DEFAULT NULL,
  p_proposed_start_date date DEFAULT NULL,
  p_estimated_delivery_date date DEFAULT NULL,
  p_counter_terms text DEFAULT NULL,
  p_special_requirements text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_response_id uuid;
  v_job record;
  v_poster_profile_id uuid;
  v_lawyer_user_id uuid;
  v_lawyer_profile_id uuid;
  v_lawyer_name text;
BEGIN
  v_lawyer_user_id := auth.uid();
  
  -- Get lawyer's profile ID and name
  SELECT id, first_name, last_name 
  INTO v_lawyer_profile_id, v_lawyer_name, v_lawyer_name
  FROM public.profiles 
  WHERE user_id = v_lawyer_user_id;
  
  IF v_lawyer_profile_id IS NULL THEN
    RAISE EXCEPTION 'Profile not found for user';
  END IF;

  -- Get job details and poster
  SELECT * INTO v_job FROM public.jobs WHERE id = p_job_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Job not found';
  END IF;

  -- Get poster's profile ID
  SELECT id INTO v_poster_profile_id 
  FROM public.profiles 
  WHERE user_id = v_job.posted_by;

  -- Insert job response
  INSERT INTO public.job_responses (
    job_id,
    lawyer_id,
    response_type,
    status,
    negotiation_round,
    is_active,
    payment_type,
    proposed_rate,
    fixed_price_amount,
    payment_terms,
    estimated_hours,
    proposed_start_date,
    estimated_delivery_date,
    counter_terms,
    special_requirements
  ) VALUES (
    p_job_id,
    v_lawyer_user_id,
    'initial',
    'submitted',
    1,
    true,
    p_payment_type,
    p_proposed_rate,
    p_fixed_price_amount,
    p_payment_terms,
    p_estimated_hours,
    p_proposed_start_date,
    p_estimated_delivery_date,
    p_counter_terms,
    p_special_requirements
  ) RETURNING id INTO v_response_id;

  -- Create/update negotiation thread
  INSERT INTO public.negotiation_threads (
    job_id,
    lawyer_id,
    current_active_response_id,
    thread_status,
    whose_turn,
    updated_at
  ) VALUES (
    p_job_id,
    v_lawyer_user_id,
    v_response_id,
    'negotiating',
    'job_poster',
    now()
  ) ON CONFLICT (job_id, lawyer_id)
  DO UPDATE SET
    current_active_response_id = EXCLUDED.current_active_response_id,
    thread_status = 'negotiating',
    whose_turn = 'job_poster',
    updated_at = now();

  -- Notify job poster (use profile ID if available, fallback to auth user ID)
  INSERT INTO public.notifications (
    user_id,
    title,
    content,
    type,
    related_id
  ) VALUES (
    COALESCE(v_poster_profile_id, v_job.posted_by),
    'New Job Response',
    format('%s has responded to your job: "%s"', v_lawyer_name, v_job.job_title),
    'job_response',
    p_job_id
  );

  RETURN v_response_id;
END;
$$;

-- 4. Create atomic RPC for counter offers
CREATE OR REPLACE FUNCTION public.submit_counter_offer(
  p_parent_response_id uuid,
  p_payment_type text,
  p_proposed_rate numeric DEFAULT NULL,
  p_fixed_price_amount numeric DEFAULT NULL,
  p_payment_terms text DEFAULT NULL,
  p_estimated_hours integer DEFAULT NULL,
  p_proposed_start_date date DEFAULT NULL,
  p_estimated_delivery_date date DEFAULT NULL,
  p_counter_terms text DEFAULT NULL,
  p_special_requirements text DEFAULT NULL,
  p_change_summary text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_parent_response record;
  v_job record;
  v_new_response_id uuid;
  v_poster_profile_id uuid;
  v_lawyer_profile record;
  v_current_user_id uuid;
  v_is_poster_countering boolean;
  v_new_whose_turn text;
  v_recipient_id uuid;
  v_actor_name text;
BEGIN
  v_current_user_id := auth.uid();
  
  -- Get parent response and validate access
  SELECT * INTO v_parent_response 
  FROM public.job_responses 
  WHERE id = p_parent_response_id;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Parent response not found';
  END IF;

  -- Get job details
  SELECT * INTO v_job FROM public.jobs WHERE id = v_parent_response.job_id;
  
  -- Get lawyer profile details
  SELECT * INTO v_lawyer_profile 
  FROM public.profiles 
  WHERE user_id = v_parent_response.lawyer_id;

  -- Get poster profile ID
  SELECT id INTO v_poster_profile_id 
  FROM public.profiles 
  WHERE user_id = v_job.posted_by;

  -- Determine who is countering
  v_is_poster_countering := (v_current_user_id = v_job.posted_by);
  
  -- Authorization check
  IF NOT (v_current_user_id = v_job.posted_by OR v_current_user_id = v_parent_response.lawyer_id) THEN
    RAISE EXCEPTION 'Not authorized to counter this response';
  END IF;

  -- Deactivate parent response
  UPDATE public.job_responses 
  SET is_active = false 
  WHERE id = p_parent_response_id;

  -- Create new counter offer
  INSERT INTO public.job_responses (
    job_id,
    lawyer_id,
    response_type,
    parent_response_id,
    negotiation_round,
    is_active,
    status,
    payment_type,
    proposed_rate,
    fixed_price_amount,
    payment_terms,
    estimated_hours,
    proposed_start_date,
    estimated_delivery_date,
    counter_terms,
    special_requirements,
    change_summary
  ) VALUES (
    v_parent_response.job_id,
    v_parent_response.lawyer_id,
    'counter_offer',
    p_parent_response_id,
    COALESCE(v_parent_response.negotiation_round, 1) + 1,
    true,
    'submitted',
    p_payment_type,
    p_proposed_rate,
    p_fixed_price_amount,
    p_payment_terms,
    p_estimated_hours,
    p_proposed_start_date,
    p_estimated_delivery_date,
    p_counter_terms,
    p_special_requirements,
    p_change_summary
  ) RETURNING id INTO v_new_response_id;

  -- Update negotiation thread
  v_new_whose_turn := CASE WHEN v_is_poster_countering THEN 'lawyer' ELSE 'job_poster' END;
  
  UPDATE public.negotiation_threads 
  SET current_active_response_id = v_new_response_id,
      whose_turn = v_new_whose_turn,
      updated_at = now()
  WHERE job_id = v_parent_response.job_id 
    AND lawyer_id = v_parent_response.lawyer_id;

  -- Determine recipient and actor for notification
  IF v_is_poster_countering THEN
    v_recipient_id := v_parent_response.lawyer_id; -- This is actually a user_id stored in lawyer_id
    -- Convert to profile ID if needed
    SELECT id INTO v_recipient_id FROM public.profiles WHERE user_id = v_parent_response.lawyer_id;
    v_recipient_id := COALESCE(v_recipient_id, v_parent_response.lawyer_id);
    
    -- Get poster name
    SELECT COALESCE(first_name || ' ' || last_name, display_name, 'Job Poster') INTO v_actor_name
    FROM public.profiles WHERE user_id = v_job.posted_by;
  ELSE
    v_recipient_id := COALESCE(v_poster_profile_id, v_job.posted_by);
    v_actor_name := COALESCE(v_lawyer_profile.first_name || ' ' || v_lawyer_profile.last_name, 'Lawyer');
  END IF;

  -- Send notification
  INSERT INTO public.notifications (
    user_id,
    title,
    content,
    type,
    related_id
  ) VALUES (
    v_recipient_id,
    'Counter Offer Received',
    format('%s has sent a counter offer for "%s". %s', 
           v_actor_name, 
           v_job.job_title,
           COALESCE('Changes: ' || p_change_summary, 'Terms updated')),
    'counter_offer',
    v_parent_response.job_id
  );

  RETURN v_new_response_id;
END;
$$;