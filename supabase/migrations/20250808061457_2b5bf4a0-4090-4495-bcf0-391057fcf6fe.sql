
-- Phase 1 completion + Phase 2/3 SQL hardening (idempotent)

-- A) Harden remaining SECURITY DEFINER functions with search_path='' and fully-qualified names

-- A.1) audit_role_changes
CREATE OR REPLACE FUNCTION public.audit_role_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.log_security_event(
      auth.uid(),
      'role_assigned',
      jsonb_build_object(
        'target_user_id', NEW.user_id,
        'role', NEW.role,
        'assigned_at', now()
      ),
      NULL,
      NULL,
      NULL,
      30
    );
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.log_security_event(
      auth.uid(),
      'role_removed',
      jsonb_build_object(
        'target_user_id', OLD.user_id,
        'role', OLD.role,
        'removed_at', now()
      ),
      NULL,
      NULL,
      NULL,
      30
    );
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$function$;

-- A.2) trigger_document_audit
CREATE OR REPLACE FUNCTION public.trigger_document_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.log_document_action(
      NEW.id, 
      'upload',
      NULL,
      NULL,
      NULL,
      NULL,
      jsonb_build_object(
        'file_name', NEW.file_name,
        'file_size', NEW.file_size,
        'uploaded_at', NEW.uploaded_at
      )
    );
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.document_category IS DISTINCT FROM NEW.document_category THEN
      PERFORM public.log_document_action(
        NEW.id,
        'categorize',
        OLD.document_category,
        NEW.document_category,
        NULL,
        NULL,
        jsonb_build_object(
          'changed_at', now(),
          'file_name', NEW.file_name
        )
      );
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.log_document_action(
      OLD.id, 
      'delete',
      NULL,
      NULL,
      NULL,
      NULL,
      jsonb_build_object(
        'file_name', OLD.file_name,
        'file_size', OLD.file_size,
        'deleted_at', now()
      )
    );
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$function$;


-- B) RLS protections for sensitive content tables

-- B.1) indexed_documents: enable RLS with least-privilege read-only visibility
ALTER TABLE public.indexed_documents ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname='public' AND tablename='indexed_documents' 
      AND policyname='Users can view indexed documents for accessible matters'
  ) THEN
    CREATE POLICY "Users can view indexed documents for accessible matters"
    ON public.indexed_documents FOR SELECT
    USING (
      EXISTS (
        SELECT 1
        FROM public.matters m
        JOIN public.jobs j ON j.id = m.job_id
        WHERE m.id = public.indexed_documents.matter_id
          AND (
            j.posted_by = auth.uid()
            OR auth.uid() = m.instructing_lawyer_id
            OR auth.uid() = m.responding_lawyer_id
          )
      )
      OR EXISTS (
        SELECT 1
        FROM public.matter_participants mp
        WHERE mp.matter_id = public.indexed_documents.matter_id
          AND auth.uid() = mp.lawyer_profile_id
      )
    );
  END IF;
END $$;

-- B.2) document_parsing_logs: admin-only visibility
ALTER TABLE public.document_parsing_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname='public' AND tablename='document_parsing_logs' 
      AND policyname='Admins can view document parsing logs'
  ) THEN
    CREATE POLICY "Admins can view document parsing logs"
    ON public.document_parsing_logs FOR SELECT
    USING (public.has_role(auth.uid(), 'admin'));
  END IF;
END $$;

-- B.3) message_attachments: restrict read to participants of the related matter
ALTER TABLE public.message_attachments ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname='public' AND tablename='message_attachments' 
      AND policyname='Participants can view message attachments for matter documents'
  ) THEN
    CREATE POLICY "Participants can view message attachments for matter documents"
    ON public.message_attachments FOR SELECT
    USING (
      EXISTS (
        SELECT 1
        FROM public.matter_documents md
        JOIN public.matters m ON m.id = md.matter_id
        JOIN public.jobs j ON j.id = m.job_id
        WHERE md.id = public.message_attachments.matter_document_id
          AND (
            j.posted_by = auth.uid()
            OR auth.uid() = m.instructing_lawyer_id
            OR auth.uid() = m.responding_lawyer_id
          )
      )
      OR EXISTS (
        SELECT 1
        FROM public.matter_documents md2
        JOIN public.matter_participants mp ON mp.matter_id = md2.matter_id
        WHERE md2.id = public.message_attachments.matter_document_id
          AND auth.uid() = mp.lawyer_profile_id
      )
    );
  END IF;
END $$;


-- C) Maintenance triggers for updated_at timestamps

-- user_mfa.updated_at
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'set_timestamp_user_mfa') THEN
    CREATE OR REPLACE FUNCTION public.set_timestamp_user_mfa()
    RETURNS trigger
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path TO ''
    AS $fn$
    BEGIN
      NEW.updated_at := now();
      RETURN NEW;
    END;
    $fn$;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='trg_user_mfa_set_timestamp') THEN
    CREATE TRIGGER trg_user_mfa_set_timestamp
    BEFORE UPDATE ON public.user_mfa
    FOR EACH ROW
    EXECUTE FUNCTION public.set_timestamp_user_mfa();
  END IF;
END $$;

-- user_sessions.last_active_at auto-bump when updated
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'touch_last_active_user_sessions') THEN
    CREATE OR REPLACE FUNCTION public.touch_last_active_user_sessions()
    RETURNS trigger
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path TO ''
    AS $fn$
    BEGIN
      NEW.last_active_at := now();
      RETURN NEW;
    END;
    $fn$;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='trg_user_sessions_touch_last_active') THEN
    CREATE TRIGGER trg_user_sessions_touch_last_active
    BEFORE UPDATE ON public.user_sessions
    FOR EACH ROW
    EXECUTE FUNCTION public.touch_last_active_user_sessions();
  END IF;
END $$;


-- D) JSONB indexing to support threat/incident queries and guard against slow scans

-- incident_timeline.action_details
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_incident_timeline_action_details_gin') THEN
    CREATE INDEX idx_incident_timeline_action_details_gin
    ON public.incident_timeline USING GIN (action_details jsonb_path_ops);
  END IF;
END $$;

-- automated_responses.trigger_conditions / response_actions
DO $$
BEGIN
  IF to_regclass('public.automated_responses') IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_automated_responses_trigger_conditions_gin') THEN
      CREATE INDEX idx_automated_responses_trigger_conditions_gin
      ON public.automated_responses USING GIN (trigger_conditions jsonb_path_ops);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_automated_responses_response_actions_gin') THEN
      CREATE INDEX idx_automated_responses_response_actions_gin
      ON public.automated_responses USING GIN (response_actions jsonb_path_ops);
    END IF;
  END IF;
END $$;

-- monitoring_rules.conditions / actions
DO $$
BEGIN
  IF to_regclass('public.monitoring_rules') IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_monitoring_rules_conditions_gin') THEN
      CREATE INDEX idx_monitoring_rules_conditions_gin
      ON public.monitoring_rules USING GIN (conditions jsonb_path_ops);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_monitoring_rules_actions_gin') THEN
      CREATE INDEX idx_monitoring_rules_actions_gin
      ON public.monitoring_rules USING GIN (actions jsonb_path_ops);
    END IF;
  END IF;
END $$;
