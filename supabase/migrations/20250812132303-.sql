-- Utility: sanitize phone numbers by removing non-digits, keeping leading +
CREATE OR REPLACE FUNCTION public.sanitize_phone(p_phone text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT CASE 
    WHEN p_phone IS NULL THEN NULL
    ELSE regexp_replace(p_phone, '[^0-9+]', '', 'g')
  END;
$$;

-- RPC to mark profile last sms sent (bypass RLS)
CREATE OR REPLACE FUNCTION public.mark_capacity_sms_sent(p_member_id uuid, p_sent_at timestamptz DEFAULT now())
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE public.profiles
  SET capacity_last_sms_sent = COALESCE(p_sent_at, now())
  WHERE id = p_member_id;
  RETURN FOUND;
END;
$$;

-- RPC to record a capacity webhook reply and update related tables (bypass RLS)
CREATE OR REPLACE FUNCTION public.record_capacity_webhook(
  p_member_id uuid DEFAULT NULL,
  p_phone text DEFAULT NULL,
  p_capacity integer DEFAULT NULL,
  p_message text DEFAULT NULL,
  p_received_at timestamptz DEFAULT now()
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_member_id uuid;
  v_phone text;
BEGIN
  v_member_id := p_member_id;
  v_phone := public.sanitize_phone(p_phone);

  IF v_member_id IS NULL AND v_phone IS NOT NULL THEN
    SELECT id INTO v_member_id
    FROM public.profiles
    WHERE public.sanitize_phone(capacity_sms_phone) = v_phone
    LIMIT 1;
  END IF;

  IF v_member_id IS NULL THEN
    RETURN false; -- cannot match member
  END IF;

  -- Log reply
  INSERT INTO public.capacity_sms_log (
    member_id, phone, message, sent_at, status, response_received, response_text, response_at
  ) VALUES (
    v_member_id, v_phone, NULL, COALESCE(p_received_at, now()), 'replied', true, p_message, COALESCE(p_received_at, now())
  );

  -- Update capacity if provided and valid
  IF p_capacity IS NOT NULL AND p_capacity BETWEEN 1 AND 5 THEN
    UPDATE public.profiles
    SET current_capacity = p_capacity,
        capacity_last_updated = COALESCE(p_received_at, now())
    WHERE id = v_member_id;

    INSERT INTO public.profile_capacity_history (member_id, capacity_level, reported_at, source, notes)
    VALUES (v_member_id, p_capacity, COALESCE(p_received_at, now()), 'sms', 'updated via webhook');
  END IF;

  -- Update response rate metric
  PERFORM public.update_capacity_response_rate(v_member_id);
  RETURN true;
END;
$$;