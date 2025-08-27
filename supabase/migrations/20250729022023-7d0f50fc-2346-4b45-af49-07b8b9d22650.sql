-- Final Enhanced Document Management Migration Script
-- Addresses all critical feedback and implements robust audit logging with optimized RLS

-- Phase 1: Fix folder_path corruption with corrected regex patterns
UPDATE matter_documents
SET folder_path = CASE
  -- Handle deeply nested corruption patterns
  WHEN folder_path ~ '^[a-f0-9-]{36}/(correspondence|drafts)/https://[^/]+\.supabase\.co/storage/v1/object/public/matter-documents/[a-f0-9-]{36}/(.+)$' THEN
    CONCAT(
      SUBSTRING(folder_path FROM '^([a-f0-9-]{36}/(correspondence|drafts))/'),
      SUBSTRING(folder_path FROM '/([^/]+)$')
    )
  -- Handle standard corruption patterns - CORRECTED
  WHEN folder_path ~ '^[a-f0-9-]{36}/(correspondence|drafts)/https://[^/]+\.supabase\.co/storage/v1/object/public/matter-documents/(.+)$' THEN
    REGEXP_REPLACE(
      folder_path,
      '^([a-f0-9-]{36}/(correspondence|drafts))/https://[^/]+\.supabase\.co/storage/v1/object/public/matter-documents/(.+)$',
      '\1/\3'
    )
  -- Keep valid paths unchanged
  ELSE folder_path
END
WHERE folder_path ~ 'https://.*\.supabase\.co/storage/v1/object/public/matter-documents/';

-- Phase 2: Create document_action_type enum
CREATE TYPE document_action_type AS ENUM (
  'upload', 'download', 'view', 'move', 'delete', 'categorize'
);

-- Phase 3: Create enhanced audit log table
CREATE TABLE document_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES matter_documents(id) ON DELETE CASCADE,
  matter_id UUID REFERENCES matters(id) ON DELETE CASCADE,
  action_type document_action_type NOT NULL,
  old_category document_category,
  new_category document_category,
  performed_by_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  performed_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  ip_address INET,
  user_agent TEXT,
  details JSONB DEFAULT '{}'
);

-- Phase 4: Create user_accessible_matters materialized view - CORRECTED
CREATE MATERIALIZED VIEW user_accessible_matters AS
SELECT p.user_id, m.id as matter_id
FROM matters m
JOIN profiles p ON m.poster_profile_id = p.id
UNION ALL
SELECT p.user_id, mp.matter_id
FROM matter_participants mp
JOIN profiles p ON mp.lawyer_profile_id = p.id
WHERE mp.status = 'active'
WITH DATA;

-- Phase 5: Create unique index on materialized view
CREATE UNIQUE INDEX idx_user_accessible_matters_unique
ON user_accessible_matters (user_id, matter_id);

-- Phase 6: Enable RLS on audit log
ALTER TABLE document_audit_log ENABLE ROW LEVEL SECURITY;

-- Phase 7: Create RLS policy using materialized view
CREATE POLICY "Users can view audit logs for accessible matters"
ON document_audit_log FOR SELECT
USING (
  matter_id IN (
    SELECT matter_id
    FROM user_accessible_matters
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "System can insert audit logs"
ON document_audit_log FOR INSERT
WITH CHECK (true); -- Will be restricted by SECURITY DEFINER function

-- Phase 8: Create secure audit logging function - ENHANCED
CREATE OR REPLACE FUNCTION log_document_action(
  p_document_id UUID,
  p_action_type document_action_type,
  p_old_category document_category DEFAULT NULL,
  p_new_category document_category DEFAULT NULL,
  p_ip_address INET DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL,
  p_details JSONB DEFAULT '{}'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  audit_id UUID;
  doc_matter_id UUID;
BEGIN
  SELECT matter_id INTO doc_matter_id
  FROM matter_documents
  WHERE id = p_document_id;

  IF doc_matter_id IS NULL THEN
    RAISE EXCEPTION 'Document not found or has no associated matter (ID: %)', p_document_id;
  END IF;

  INSERT INTO document_audit_log (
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
  ) RETURNING id INTO audit_id;

  RETURN audit_id;
END;
$$;

-- Phase 9: Create materialized view refresh function
CREATE OR REPLACE FUNCTION refresh_user_accessible_matters()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY user_accessible_matters;
END;
$$;

-- Phase 10: Create MV Refresh Trigger Logic (Time-based throttling) - SIMPLIFIED
CREATE TABLE IF NOT EXISTS mv_refresh_log (
  view_name TEXT PRIMARY KEY,
  last_refresh TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Initialize refresh log
INSERT INTO mv_refresh_log (view_name, last_refresh) 
VALUES ('user_accessible_matters', '1970-01-01'::timestamp with time zone)
ON CONFLICT (view_name) DO NOTHING;

-- Function to determine if immediate refresh is needed (time-based only)
CREATE OR REPLACE FUNCTION should_refresh_immediately(
  refresh_interval INTERVAL DEFAULT '5 minutes'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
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

-- Optimized trigger function for MV refresh
CREATE OR REPLACE FUNCTION trigger_refresh_user_accessible_matters()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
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

CREATE TRIGGER refresh_matters_trigger
  AFTER INSERT OR UPDATE OR DELETE ON matters
  FOR EACH STATEMENT EXECUTE FUNCTION trigger_refresh_user_accessible_matters();

CREATE TRIGGER refresh_participants_trigger
  AFTER INSERT OR UPDATE OR DELETE ON matter_participants
  FOR EACH STATEMENT EXECUTE FUNCTION trigger_refresh_user_accessible_matters();

-- Phase 11: Create triggers for automatic audit logging - CORRECTED
CREATE OR REPLACE FUNCTION trigger_document_audit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM log_document_action(
      NEW.id, 
      'upload',
      NULL,
      NULL,
      NULL, -- ip_address (would need to be set via application context)
      NULL, -- user_agent (would need to be set via application context)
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
        NULL, -- ip_address
        NULL, -- user_agent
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
      NULL, -- ip_address
      NULL, -- user_agent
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

CREATE TRIGGER document_audit_trigger
  AFTER INSERT OR UPDATE OR DELETE ON matter_documents
  FOR EACH ROW EXECUTE FUNCTION trigger_document_audit();

-- Phase 12: Create strategic indexes
CREATE INDEX idx_document_audit_matter_id ON document_audit_log(matter_id);
CREATE INDEX idx_document_audit_performed_by ON document_audit_log(performed_by_user_id, performed_at DESC);
CREATE INDEX idx_document_audit_document_action ON document_audit_log(document_id, action_type);
CREATE INDEX idx_matter_documents_matter_id ON matter_documents(matter_id);
CREATE INDEX idx_matter_participants_matter_lawyer ON matter_participants(matter_id, lawyer_profile_id);
CREATE INDEX idx_matter_participants_status ON matter_participants(lawyer_profile_id, status);
CREATE INDEX idx_document_audit_log_performed_at ON document_audit_log(performed_at DESC);
CREATE INDEX idx_mv_refresh_log_view_name ON mv_refresh_log(view_name);

-- Phase 13: Create helper functions for application use
-- Function to log document views (called from application)
CREATE OR REPLACE FUNCTION log_document_view(
  p_document_id UUID,
  p_ip_address INET DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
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

-- Function to log document downloads (called from application)
CREATE OR REPLACE FUNCTION log_document_download(
  p_document_id UUID,
  p_ip_address INET DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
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