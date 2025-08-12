-- Capacity tracking foundation migration (idempotent)
-- 1) Ensure required extensions schema and cron/net extensions
CREATE SCHEMA IF NOT EXISTS extensions;
GRANT USAGE ON SCHEMA extensions TO PUBLIC;

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- 2) Profile columns for capacity tracking and consent (Spam Act compliant)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS current_capacity integer,
  ADD COLUMN IF NOT EXISTS capacity_last_updated timestamptz,
  ADD COLUMN IF NOT EXISTS capacity_sms_opt_in boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS capacity_last_sms_sent timestamptz,
  ADD COLUMN IF NOT EXISTS capacity_sms_phone text,
  ADD COLUMN IF NOT EXISTS sms_consent_date timestamptz,
  ADD COLUMN IF NOT EXISTS sms_consent_ip_address inet,
  ADD COLUMN IF NOT EXISTS sms_consent_method text,
  ADD COLUMN IF NOT EXISTS capacity_by_practice_area jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS capacity_response_rate numeric,
  ADD COLUMN IF NOT EXISTS capacity_last_streak integer DEFAULT 0;

-- Add safe CHECK constraints (immutable checks only)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'profiles_current_capacity_range_chk'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_current_capacity_range_chk
      CHECK (current_capacity IS NULL OR (current_capacity >= 1 AND current_capacity <= 5));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'profiles_sms_consent_method_chk'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_sms_consent_method_chk
      CHECK (sms_consent_method IS NULL OR sms_consent_method IN ('web_form','phone_verification','member_signup'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'profiles_capacity_response_rate_chk'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_capacity_response_rate_chk
      CHECK (capacity_response_rate IS NULL OR (capacity_response_rate >= 0 AND capacity_response_rate <= 100));
  END IF;
END $$;

-- 3) History of reported capacity
CREATE TABLE IF NOT EXISTS public.profile_capacity_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  capacity_level integer NOT NULL CHECK (capacity_level >= 1 AND capacity_level <= 5),
  reported_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL DEFAULT 'web' CHECK (source IN ('sms','web','admin','import')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profile_capacity_history ENABLE ROW LEVEL SECURITY;

-- Self access + admin/moderator oversight
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='profile_capacity_history' AND policyname='Members can view their own capacity history'
  ) THEN
    CREATE POLICY "Members can view their own capacity history"
      ON public.profile_capacity_history
      FOR SELECT
      USING (
        member_id IN (
          SELECT p.id FROM public.profiles p WHERE p.user_id = auth.uid()
        ) OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='profile_capacity_history' AND policyname='Members can insert their own capacity history'
  ) THEN
    CREATE POLICY "Members can insert their own capacity history"
      ON public.profile_capacity_history
      FOR INSERT
      WITH CHECK (
        member_id IN (
          SELECT p.id FROM public.profiles p WHERE p.user_id = auth.uid()
        ) OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
      );
  END IF;
END $$;

-- 4) SMS log for capacity prompts and replies
CREATE TABLE IF NOT EXISTS public.capacity_sms_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  phone text,
  message text,
  sent_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','delivered','failed','replied','opted_out')),
  error text,
  response_received boolean NOT NULL DEFAULT false,
  response_text text,
  response_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.capacity_sms_log ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='capacity_sms_log' AND policyname='Members can view their own capacity sms logs'
  ) THEN
    CREATE POLICY "Members can view their own capacity sms logs"
      ON public.capacity_sms_log
      FOR SELECT
      USING (
        member_id IN (SELECT p.id FROM public.profiles p WHERE p.user_id = auth.uid())
        OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='capacity_sms_log' AND policyname='Admins and members can insert capacity sms logs'
  ) THEN
    CREATE POLICY "Admins and members can insert capacity sms logs"
      ON public.capacity_sms_log
      FOR INSERT
      WITH CHECK (
        member_id IN (SELECT p.id FROM public.profiles p WHERE p.user_id = auth.uid())
        OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
      );
  END IF;
END $$;

-- 5) Helper functions
CREATE OR REPLACE FUNCTION public.update_capacity_response_rate(member_uuid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  total_requests INTEGER := 0;
  successful_responses INTEGER := 0;
BEGIN
  SELECT COUNT(*), COUNT(CASE WHEN response_received THEN 1 END)
    INTO total_requests, successful_responses
  FROM public.capacity_sms_log
  WHERE member_id = member_uuid
    AND sent_at > NOW() - INTERVAL '12 weeks';

  IF total_requests > 0 THEN
    UPDATE public.profiles
    SET capacity_response_rate = (successful_responses::numeric / total_requests * 100)
    WHERE id = member_uuid;
  ELSE
    UPDATE public.profiles
    SET capacity_response_rate = NULL
    WHERE id = member_uuid;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.cleanup_old_capacity_logs()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  DELETE FROM public.capacity_sms_log 
  WHERE created_at < NOW() - INTERVAL '7 years';

  DELETE FROM public.profile_capacity_history 
  WHERE created_at < NOW() - INTERVAL '7 years';
END;
$$;

-- 6) Triggers to record capacity changes and timestamp updates
CREATE OR REPLACE FUNCTION public.touch_capacity_last_updated()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF COALESCE(NEW.current_capacity, -1) <> COALESCE(OLD.current_capacity, -1) THEN
      NEW.capacity_last_updated := now();
    END IF;
  ELSIF TG_OP = 'INSERT' THEN
    IF NEW.current_capacity IS NOT NULL AND NEW.capacity_last_updated IS NULL THEN
      NEW.capacity_last_updated := now();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_touch_capacity_last_updated ON public.profiles;
CREATE TRIGGER trg_touch_capacity_last_updated
BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.touch_capacity_last_updated();

CREATE OR REPLACE FUNCTION public.record_capacity_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.current_capacity IS NOT NULL THEN
      INSERT INTO public.profile_capacity_history (member_id, capacity_level, reported_at, source, notes)
      VALUES (NEW.id, NEW.current_capacity, COALESCE(NEW.capacity_last_updated, now()), 'web', 'initial capacity set');
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF COALESCE(NEW.current_capacity, -1) <> COALESCE(OLD.current_capacity, -1) THEN
      INSERT INTO public.profile_capacity_history (member_id, capacity_level, reported_at, source, notes)
      VALUES (NEW.id, NEW.current_capacity, COALESCE(NEW.capacity_last_updated, now()), 'web', 'auto-recorded change');
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_record_capacity_change ON public.profiles;
CREATE TRIGGER trg_record_capacity_change
AFTER INSERT OR UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.record_capacity_change();

-- 7) Helpful indexes
CREATE INDEX IF NOT EXISTS idx_profiles_capacity_opt_in
  ON public.profiles (capacity_sms_opt_in, current_capacity, capacity_last_updated);

CREATE INDEX IF NOT EXISTS idx_profiles_available_capacity
  ON public.profiles (current_capacity, capacity_last_updated)
  WHERE capacity_sms_opt_in = true 
    AND current_capacity IN (1,2,3)
    AND capacity_last_updated > NOW() - INTERVAL '2 weeks';

CREATE INDEX IF NOT EXISTS idx_capacity_history_member_time
  ON public.profile_capacity_history (member_id, reported_at DESC);

CREATE INDEX IF NOT EXISTS idx_capacity_history_analytics
  ON public.profile_capacity_history (reported_at, capacity_level)
  WHERE reported_at > NOW() - INTERVAL '6 months';

CREATE INDEX IF NOT EXISTS idx_capacity_sms_log_member_time
  ON public.capacity_sms_log (member_id, sent_at DESC);

CREATE INDEX IF NOT EXISTS idx_capacity_sms_log_status
  ON public.capacity_sms_log (status);

-- 8) Seed advanced app settings (idempotent)
INSERT INTO public.app_settings (key, value)
VALUES (
  'capacity_sms_advanced_config',
  jsonb_build_object(
    'practice_area_targeting', true,
    'response_incentives', jsonb_build_object(
      'streak_rewards', true,
      'monthly_recognition', true
    ),
    'emergency_overrides', jsonb_build_object(
      'disable_all_sms', false,
      'high_priority_only', false
    ),
    'member_preferences', jsonb_build_object(
      'allow_custom_schedules', true,
      'min_capacity_change_threshold', 1
    )
  )
)
ON CONFLICT (key) DO NOTHING;

-- 9) Schedule annual cleanup via pg_cron (runs Jan 1st 02:00)
DO $$
BEGIN
  PERFORM 1 FROM extensions.cron.job WHERE jobname = 'annual-capacity-cleanup';
  IF NOT FOUND THEN
    PERFORM extensions.cron.schedule(
      'annual-capacity-cleanup',
      '0 2 1 1 *',
      $$SELECT public.cleanup_old_capacity_logs();$$
    );
  END IF;
END $$;
