
-- Phase 1: Critical Security Infrastructure Hardening (idempotent and safe)

-- 1) MFA backing table + RLS (flexible for future WebAuthn via `method`)
CREATE TABLE IF NOT EXISTS public.user_mfa (
  user_id uuid PRIMARY KEY,
  secret_key text NOT NULL,
  is_verified boolean NOT NULL DEFAULT false,
  verified_at timestamptz,
  last_used_at timestamptz,
  method text NOT NULL DEFAULT 'totp', -- future: 'webauthn', etc.
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_mfa ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_mfa' AND policyname='Users can view own mfa'
  ) THEN
    CREATE POLICY "Users can view own mfa"
      ON public.user_mfa FOR SELECT
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_mfa' AND policyname='Users can create own mfa'
  ) THEN
    CREATE POLICY "Users can create own mfa"
      ON public.user_mfa FOR INSERT
      WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_mfa' AND policyname='Users can update own mfa'
  ) THEN
    CREATE POLICY "Users can update own mfa"
      ON public.user_mfa FOR UPDATE
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_mfa' AND policyname='Users can delete own mfa'
  ) THEN
    CREATE POLICY "Users can delete own mfa"
      ON public.user_mfa FOR DELETE
      USING (auth.uid() = user_id);
  END IF;
END$$;


-- 2) User sessions table + RLS + enforcement trigger (deactivate all extras in one pass)
CREATE TABLE IF NOT EXISTS public.user_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  session_id text NOT NULL UNIQUE,
  device_fingerprint text,
  ip_address inet,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_active_at timestamptz NOT NULL DEFAULT now(),
  is_active boolean NOT NULL DEFAULT true
);

ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_sessions' AND policyname='Users can view own sessions'
  ) THEN
    CREATE POLICY "Users can view own sessions"
      ON public.user_sessions FOR SELECT
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_sessions' AND policyname='Users can create own sessions'
  ) THEN
    CREATE POLICY "Users can create own sessions"
      ON public.user_sessions FOR INSERT
      WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_sessions' AND policyname='Users can update own sessions'
  ) THEN
    CREATE POLICY "Users can update own sessions"
      ON public.user_sessions FOR UPDATE
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_sessions' AND policyname='Users can delete own sessions'
  ) THEN
    CREATE POLICY "Users can delete own sessions"
      ON public.user_sessions FOR DELETE
      USING (auth.uid() = user_id);
  END IF;
END$$;

-- Enforcement function: deactivate all sessions beyond max for the user (efficient single UPDATE)
CREATE OR REPLACE FUNCTION public.enforce_max_active_sessions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_user_id uuid;
  v_limit integer := 5; -- default max active sessions per user
BEGIN
  v_user_id := COALESCE(NEW.user_id, OLD.user_id);

  WITH ranked AS (
    SELECT id,
           row_number() OVER (ORDER BY last_active_at DESC) AS rn
    FROM public.user_sessions
    WHERE user_id = v_user_id AND is_active = true
  )
  UPDATE public.user_sessions us
  SET is_active = false
  FROM ranked r
  WHERE us.id = r.id
    AND r.rn > v_limit;

  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Trigger to enforce session limit after insert/update
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_enforce_max_active_sessions_ins'
  ) THEN
    CREATE TRIGGER trg_enforce_max_active_sessions_ins
      AFTER INSERT ON public.user_sessions
      FOR EACH ROW
      EXECUTE FUNCTION public.enforce_max_active_sessions();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_enforce_max_active_sessions_upd'
  ) THEN
    CREATE TRIGGER trg_enforce_max_active_sessions_upd
      AFTER UPDATE ON public.user_sessions
      FOR EACH ROW
      EXECUTE FUNCTION public.enforce_max_active_sessions();
  END IF;
END$$;


-- 3) Harden SECURITY DEFINER functions with search_path='' and fully-qualified names

-- 3.1) refresh_user_accessible_matters
CREATE OR REPLACE FUNCTION public.refresh_user_accessible_matters()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.user_accessible_matters;
END;
$$;

-- 3.2) trigger_refresh_user_accessible_matters
CREATE OR REPLACE FUNCTION public.trigger_refresh_user_accessible_matters()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF public.should_refresh_immediately() THEN
    PERFORM public.refresh_user_accessible_matters();
    UPDATE public.mv_refresh_log
    SET last_refresh = now()
    WHERE view_name = 'user_accessible_matters';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- 3.3) log_document_action
CREATE OR REPLACE FUNCTION public.log_document_action(
  p_document_id uuid,
  p_action_type public.document_action_type,
  p_old_category public.document_category DEFAULT NULL,
  p_new_category public.document_category DEFAULT NULL,
  p_ip_address inet DEFAULT NULL,
  p_user_agent text DEFAULT NULL,
  p_details jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  audit_id uuid;
  doc_matter_id uuid;
BEGIN
  SELECT matter_id INTO doc_matter_id
  FROM public.matter_documents
  WHERE id = p_document_id;

  IF doc_matter_id IS NULL THEN
    RAISE EXCEPTION 'Document not found or has no associated matter (ID: %)', p_document_id;
  END IF;

  INSERT INTO public.document_audit_log (
    document_id,
    matter_id,
    action_type,
    old_category,
    new_category,
    performed_by_user_id,
    ip_address,
    user_agent,
    details
  ) VALUES (
    p_document_id,
    doc_matter_id,
    p_action_type,
    p_old_category,
    p_new_category,
    auth.uid(),
    p_ip_address,
    p_user_agent,
    p_details
  )
  RETURNING id INTO audit_id;

  RETURN audit_id;
END;
$$;

-- 3.4) log_document_view
CREATE OR REPLACE FUNCTION public.log_document_view(
  p_document_id uuid,
  p_ip_address inet DEFAULT NULL,
  p_user_agent text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  RETURN public.log_document_action(
    p_document_id,
    'view',
    NULL,
    NULL,
    p_ip_address,
    p_user_agent,
    jsonb_build_object('viewed_at', now())
  );
END;
$$;

-- 3.5) log_document_download
CREATE OR REPLACE FUNCTION public.log_document_download(
  p_document_id uuid,
  p_ip_address inet DEFAULT NULL,
  p_user_agent text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  RETURN public.log_document_action(
    p_document_id,
    'download',
    NULL,
    NULL,
    p_ip_address,
    p_user_agent,
    jsonb_build_object('downloaded_at', now())
  );
END;
$$;

-- 3.6) log_document_parsing_status_change
CREATE OR REPLACE FUNCTION public.log_document_parsing_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF OLD.parsing_status IS DISTINCT FROM NEW.parsing_status THEN
    INSERT INTO public.document_parsing_logs (
      document_id,
      parsing_status,
      error_details,
      performed_by_profile_id
    ) VALUES (
      NEW.id,
      NEW.parsing_status,
      NEW.parsing_error_details,
      NEW.modified_by_profile_id
    );
  END IF;
  RETURN NEW;
END;
$$;


-- 4) Indexes for security/performance (guarded by existence checks)

-- 4.1) security_logs
DO $$
BEGIN
  IF to_regclass('public.security_logs') IS NOT NULL THEN
    -- btree indexes
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_security_logs_user_created_at') THEN
      CREATE INDEX idx_security_logs_user_created_at ON public.security_logs (user_id, created_at DESC);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_security_logs_event_type') THEN
      CREATE INDEX idx_security_logs_event_type ON public.security_logs (event_type);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_security_logs_risk_score') THEN
      CREATE INDEX idx_security_logs_risk_score ON public.security_logs (risk_score);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_security_logs_created_at') THEN
      CREATE INDEX idx_security_logs_created_at ON public.security_logs (created_at DESC);
    END IF;

    -- GIN index on jsonb
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_security_logs_event_details_gin') THEN
      CREATE INDEX idx_security_logs_event_details_gin ON public.security_logs USING GIN (event_details jsonb_path_ops);
    END IF;
  END IF;
END $$;

-- 4.2) security_alerts
DO $$
BEGIN
  IF to_regclass('public.security_alerts') IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_security_alerts_status') THEN
      CREATE INDEX idx_security_alerts_status ON public.security_alerts (status);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_security_alerts_severity') THEN
      CREATE INDEX idx_security_alerts_severity ON public.security_alerts (severity);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_security_alerts_created_at') THEN
      CREATE INDEX idx_security_alerts_created_at ON public.security_alerts (created_at DESC);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_security_alerts_details_gin') THEN
      CREATE INDEX idx_security_alerts_details_gin ON public.security_alerts USING GIN (alert_details jsonb_path_ops);
    END IF;
  END IF;
END $$;

-- 4.3) security_incidents
DO $$
BEGIN
  IF to_regclass('public.security_incidents') IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_security_incidents_status') THEN
      CREATE INDEX idx_security_incidents_status ON public.security_incidents (status);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_security_incidents_severity') THEN
      CREATE INDEX idx_security_incidents_severity ON public.security_incidents (severity);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_security_incidents_created_at') THEN
      CREATE INDEX idx_security_incidents_created_at ON public.security_incidents (created_at DESC);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_security_incidents_details_gin') THEN
      CREATE INDEX idx_security_incidents_details_gin ON public.security_incidents USING GIN (incident_details jsonb_path_ops);
    END IF;
  END IF;
END $$;

-- 4.4) rate_limits (typical hot query filters)
DO $$
BEGIN
  IF to_regclass('public.rate_limits') IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_rate_limits_identifier_endpoint_window') THEN
      CREATE INDEX idx_rate_limits_identifier_endpoint_window
      ON public.rate_limits (identifier, endpoint, window_start DESC);
    END IF;
  END IF;
END $$;

-- 4.5) security_metrics unique index with duplicate cleanup
DO $$
BEGIN
  IF to_regclass('public.security_metrics') IS NOT NULL THEN
    -- remove duplicates before creating unique index
    WITH ranked AS (
      SELECT id,
             row_number() OVER (
               PARTITION BY metric_type, period_start, period_type
               ORDER BY id
             ) AS rn
      FROM public.security_metrics
    )
    DELETE FROM public.security_metrics sm
    USING ranked r
    WHERE sm.id = r.id AND r.rn > 1;

    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'ux_security_metrics_metric_period') THEN
      CREATE UNIQUE INDEX ux_security_metrics_metric_period
        ON public.security_metrics (metric_type, period_start, period_type);
    END IF;
  END IF;
END $$;

-- 4.6) user_sessions indexes
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_user_sessions_user_active_last') THEN
    CREATE INDEX idx_user_sessions_user_active_last
      ON public.user_sessions (user_id, is_active, last_active_at DESC);
  END IF;
END $$;


-- 5) matter_documents RLS (least-privilege baseline without breaking current inserts/reads)
-- Only enable RLS once policies exist to avoid lockouts
ALTER TABLE public.matter_documents ENABLE ROW LEVEL SECURITY;

-- SELECT: visible to job poster, instructing/responding lawyer, or matter participant
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='matter_documents' AND policyname='Participants can view matter documents'
  ) THEN
    CREATE POLICY "Participants can view matter documents"
    ON public.matter_documents FOR SELECT
    USING (
      EXISTS (
        SELECT 1
        FROM public.matters m
        JOIN public.jobs j ON j.id = m.job_id
        WHERE m.id = public.matter_documents.matter_id
          AND (
            j.posted_by = auth.uid()
            OR auth.uid() = m.instructing_lawyer_id
            OR auth.uid() = m.responding_lawyer_id
          )
      )
      OR EXISTS (
        SELECT 1
        FROM public.matter_participants mp
        WHERE mp.matter_id = public.matter_documents.matter_id
          AND auth.uid() = mp.lawyer_profile_id
      )
    );
  END IF;
END $$;

-- INSERT: only if the user is involved in the matter and the uploader profile belongs to the user
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='matter_documents' AND policyname='Participants can upload matter documents'
  ) THEN
    CREATE POLICY "Participants can upload matter documents"
    ON public.matter_documents FOR INSERT
    WITH CHECK (
      (
        EXISTS (
          SELECT 1
          FROM public.matters m
          JOIN public.jobs j ON j.id = m.job_id
          WHERE m.id = public.matter_documents.matter_id
            AND (
              j.posted_by = auth.uid()
              OR auth.uid() = m.instructing_lawyer_id
              OR auth.uid() = m.responding_lawyer_id
            )
        )
        OR EXISTS (
          SELECT 1
          FROM public.matter_participants mp
          WHERE mp.matter_id = public.matter_documents.matter_id
            AND auth.uid() = mp.lawyer_profile_id
        )
      )
      AND uploaded_by_profile_id IN (
        SELECT id FROM public.profiles WHERE user_id = auth.uid()
      )
    );
  END IF;
END $$;

