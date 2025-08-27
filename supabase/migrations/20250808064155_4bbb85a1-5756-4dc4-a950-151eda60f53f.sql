-- Re-run full migration with guard clauses for user_sessions indexes

-- 1) Ensure a single profile per user + fast searching on arrays + updated_at auto-bump
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE schemaname = 'public' AND indexname = 'ux_profiles_user_id'
  ) THEN
    CREATE UNIQUE INDEX ux_profiles_user_id ON public.profiles(user_id);
  END IF;

  IF to_regclass('public.idx_profiles_practice_areas_gin') IS NULL THEN
    CREATE INDEX idx_profiles_practice_areas_gin ON public.profiles USING gin (practice_areas);
  END IF;

  IF to_regclass('public.idx_profiles_specialization_tags_gin') IS NULL THEN
    CREATE INDEX idx_profiles_specialization_tags_gin ON public.profiles USING gin (specialization_tags);
  END IF;
END
$$;

-- Trigger to keep profiles.updated_at current
CREATE OR REPLACE FUNCTION public.set_profiles_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.set_profiles_updated_at();

-- 2) User notification preferences (persist Account Settings → Notifications)
CREATE TABLE IF NOT EXISTS public.user_notification_settings (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email_notifications boolean NOT NULL DEFAULT true,
  job_alerts boolean NOT NULL DEFAULT true,
  message_notifications boolean NOT NULL DEFAULT true,
  marketing_emails boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_notification_settings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' AND tablename = 'user_notification_settings'
      AND policyname = 'Users can view their own notification settings'
  ) THEN
    CREATE POLICY "Users can view their own notification settings"
    ON public.user_notification_settings
    FOR SELECT
    USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' AND tablename = 'user_notification_settings'
      AND policyname = 'Users can create their own notification settings'
  ) THEN
    CREATE POLICY "Users can create their own notification settings"
    ON public.user_notification_settings
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' AND tablename = 'user_notification_settings'
      AND policyname = 'Users can update their own notification settings'
  ) THEN
    CREATE POLICY "Users can update their own notification settings"
    ON public.user_notification_settings
    FOR UPDATE
    USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' AND tablename = 'user_notification_settings'
      AND policyname = 'Admins can manage notification settings'
  ) THEN
    CREATE POLICY "Admins can manage notification settings"
    ON public.user_notification_settings
    FOR ALL
    USING (has_role(auth.uid(), 'admin'::app_role))
    WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
  END IF;
END
$$;

-- Updated_at trigger for user_notification_settings
CREATE OR REPLACE FUNCTION public.set_user_notification_settings_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_user_notification_settings_updated_at ON public.user_notification_settings;
CREATE TRIGGER trg_user_notification_settings_updated_at
BEFORE UPDATE ON public.user_notification_settings
FOR EACH ROW
EXECUTE FUNCTION public.set_user_notification_settings_updated_at();

-- 3) Sessions: indexes to support Devices & Sessions and heartbeat (guarded)
DO $$
DECLARE
  has_user_sessions boolean := to_regclass('public.user_sessions') IS NOT NULL;
  has_user_id boolean;
  has_active boolean;
  has_last_active_at boolean;
  has_created_at boolean;
BEGIN
  IF has_user_sessions THEN
    SELECT EXISTS(
      SELECT 1 FROM information_schema.columns 
      WHERE table_schema='public' AND table_name='user_sessions' AND column_name='user_id'
    ) INTO has_user_id;
    SELECT EXISTS(
      SELECT 1 FROM information_schema.columns 
      WHERE table_schema='public' AND table_name='user_sessions' AND column_name='active'
    ) INTO has_active;
    SELECT EXISTS(
      SELECT 1 FROM information_schema.columns 
      WHERE table_schema='public' AND table_name='user_sessions' AND column_name='last_active_at'
    ) INTO has_last_active_at;
    SELECT EXISTS(
      SELECT 1 FROM information_schema.columns 
      WHERE table_schema='public' AND table_name='user_sessions' AND column_name='created_at'
    ) INTO has_created_at;

    IF has_user_id AND has_active AND has_last_active_at THEN
      IF to_regclass('public.idx_user_sessions_user_active') IS NULL THEN
        CREATE INDEX idx_user_sessions_user_active
        ON public.user_sessions (user_id, active, last_active_at DESC);
      END IF;
    END IF;

    IF has_user_id AND has_created_at AND has_active THEN
      IF to_regclass('public.idx_user_sessions_active_only') IS NULL THEN
        CREATE INDEX idx_user_sessions_active_only
        ON public.user_sessions (user_id, created_at)
        WHERE active = true;
      END IF;
    END IF;
  END IF;
END
$$;

-- 4) MFA admin-assisted recovery (no backup codes; formal approval flow)
CREATE TABLE IF NOT EXISTS public.mfa_recovery_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','cancelled')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz NULL,
  notes text NULL
);

ALTER TABLE public.mfa_recovery_requests ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname='public' AND tablename='mfa_recovery_requests'
      AND policyname='Users can view their own MFA recovery requests'
  ) THEN
    CREATE POLICY "Users can view their own MFA recovery requests"
    ON public.mfa_recovery_requests
    FOR SELECT
    USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname='public' AND tablename='mfa_recovery_requests'
      AND policyname='Users can create their own MFA recovery requests'
  ) THEN
    CREATE POLICY "Users can create their own MFA recovery requests"
    ON public.mfa_recovery_requests
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname='public' AND tablename='mfa_recovery_requests'
      AND policyname='Admins and moderators can manage MFA recovery requests'
  ) THEN
    CREATE POLICY "Admins and moderators can manage MFA recovery requests"
    ON public.mfa_recovery_requests
    FOR ALL
    USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
    WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));
  END IF;
END
$$;

DO $$
BEGIN
  IF to_regclass('public.idx_mfa_recovery_requests_user') IS NULL THEN
    CREATE INDEX idx_mfa_recovery_requests_user ON public.mfa_recovery_requests(user_id, status, requested_at DESC);
  END IF;
END
$$;

-- 5) Security JSONB indexes (conditional by table presence, idempotent)
DO $$
BEGIN
  IF to_regclass('public.security_logs') IS NOT NULL THEN
    IF to_regclass('public.idx_security_logs_event_details_gin') IS NULL THEN
      CREATE INDEX idx_security_logs_event_details_gin ON public.security_logs USING gin (event_details);
    END IF;
    IF to_regclass('public.idx_security_logs_core') IS NULL THEN
      CREATE INDEX idx_security_logs_core ON public.security_logs (user_id, event_type, created_at);
    END IF;
  END IF;

  IF to_regclass('public.security_alerts') IS NOT NULL THEN
    IF to_regclass('public.idx_security_alerts_details_gin') IS NULL THEN
      CREATE INDEX idx_security_alerts_details_gin ON public.security_alerts USING gin (alert_details);
    END IF;
    IF to_regclass('public.idx_security_alerts_core') IS NULL THEN
      CREATE INDEX idx_security_alerts_core ON public.security_alerts (status, severity, created_at);
    END IF;
  END IF;

  IF to_regclass('public.security_incidents') IS NOT NULL THEN
    IF to_regclass('public.idx_security_incidents_details_gin') IS NULL THEN
      CREATE INDEX idx_security_incidents_details_gin ON public.security_incidents USING gin (incident_details);
    END IF;
    IF to_regclass('public.idx_security_incidents_core') IS NULL THEN
      CREATE INDEX idx_security_incidents_core ON public.security_incidents (status, severity, created_at);
    END IF;
  END IF;
END
$$;