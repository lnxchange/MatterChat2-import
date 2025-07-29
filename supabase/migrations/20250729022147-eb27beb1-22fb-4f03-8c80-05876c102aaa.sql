-- Fix security issues identified by linter

-- Fix 1-6: Add search_path to all functions missing it
CREATE OR REPLACE FUNCTION refresh_user_accessible_matters()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY user_accessible_matters;
END;
$$;

CREATE OR REPLACE FUNCTION should_refresh_immediately(
  refresh_interval INTERVAL DEFAULT '5 minutes'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_last_refresh TIMESTAMP WITH TIME ZONE;
BEGIN
  SELECT last_refresh INTO v_last_refresh
  FROM mv_refresh_log
  WHERE view_name = 'user_accessible_matters';

  IF v_last_refresh IS NULL OR (now() - v_last_refresh) > refresh_interval THEN
    RETURN TRUE;
  END IF;

  RETURN FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION trigger_refresh_user_accessible_matters()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF should_refresh_immediately() THEN
    PERFORM refresh_user_accessible_matters();
    UPDATE mv_refresh_log 
    SET last_refresh = now() 
    WHERE view_name = 'user_accessible_matters';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE OR REPLACE FUNCTION trigger_document_audit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM log_document_action(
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
      PERFORM log_document_action(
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
    PERFORM log_document_action(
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
$$;

CREATE OR REPLACE FUNCTION log_document_view(
  p_document_id UUID,
  p_ip_address INET DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN log_document_action(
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

CREATE OR REPLACE FUNCTION log_document_download(
  p_document_id UUID,
  p_ip_address INET DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN log_document_action(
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

-- Fix 7: Enable RLS on mv_refresh_log table
ALTER TABLE mv_refresh_log ENABLE ROW LEVEL SECURITY;

-- Create policy for mv_refresh_log (only system/admin access)
CREATE POLICY "System can manage mv_refresh_log"
ON mv_refresh_log FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Fix 8: Hide materialized view from API by revoking public access
REVOKE ALL ON user_accessible_matters FROM anon, authenticated;

-- Grant select only to functions that need it (system level access)
GRANT SELECT ON user_accessible_matters TO postgres;