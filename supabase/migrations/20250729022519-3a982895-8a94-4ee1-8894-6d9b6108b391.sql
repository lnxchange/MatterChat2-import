-- CRITICAL SECURITY FIX: Update overly permissive RLS policies

-- Fix 1: Secure user_roles table - EXTREMELY CRITICAL
-- Remove existing overly permissive policies
DROP POLICY IF EXISTS "Users can view user_roles for public access" ON user_roles;
DROP POLICY IF EXISTS "Public can view user_roles" ON user_roles;

-- Create secure policies for user_roles
CREATE POLICY "Admins can manage all user roles"
ON user_roles FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can view their own roles"
ON user_roles FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Fix 2: Secure document_audit_log table
-- Update the overly permissive insert policy
DROP POLICY IF EXISTS "System can insert audit logs" ON document_audit_log;

CREATE POLICY "Authenticated users can insert audit logs"
ON document_audit_log FOR INSERT
TO authenticated
WITH CHECK (performed_by_user_id = auth.uid());

-- Fix 3: Secure jobs table - restrict public access
DROP POLICY IF EXISTS "Users can view all jobs" ON jobs;

CREATE POLICY "Authenticated users can view jobs"
ON jobs FOR SELECT
TO authenticated
USING (true);

-- Fix 4: Secure matter_documents - ensure proper authentication
-- Update policies to require authentication
DROP POLICY IF EXISTS "Matter participants can view documents" ON matter_documents;
DROP POLICY IF EXISTS "Matter participants can upload documents" ON matter_documents;

CREATE POLICY "Authenticated matter participants can view documents"
ON matter_documents FOR SELECT
TO authenticated
USING (
  (matter_id IN (
    SELECT mp.matter_id
    FROM matter_participants mp
    JOIN profiles p ON mp.lawyer_profile_id = p.id
    WHERE p.user_id = auth.uid()
  )) OR 
  (matter_id IN (
    SELECT matters.id
    FROM matters
    WHERE matters.poster_profile_id IN (
      SELECT profiles.id
      FROM profiles
      WHERE profiles.user_id = auth.uid()
    )
  ))
);

CREATE POLICY "Authenticated matter participants can upload documents"
ON matter_documents FOR INSERT
TO authenticated
WITH CHECK (
  uploaded_by_profile_id IN (
    SELECT profiles.id
    FROM profiles
    WHERE profiles.user_id = auth.uid()
  ) AND
  (matter_id IN (
    SELECT mp.matter_id
    FROM matter_participants mp
    JOIN profiles p ON mp.lawyer_profile_id = p.id
    WHERE p.user_id = auth.uid()
  )) OR 
  (matter_id IN (
    SELECT matters.id
    FROM matters
    WHERE matters.poster_profile_id IN (
      SELECT profiles.id
      FROM profiles
      WHERE profiles.user_id = auth.uid()
    )
  ))
);

-- Fix 5: Secure profiles table - remove public access
DROP POLICY IF EXISTS "Users can view all profiles" ON profiles;

CREATE POLICY "Authenticated users can view all profiles"
ON profiles FOR SELECT
TO authenticated
USING (true);

-- Fix 6: Secure rate_limits table - remove overly permissive service access
DROP POLICY IF EXISTS "Service can access rate_limits" ON rate_limits;

CREATE POLICY "System functions can access rate_limits"
ON rate_limits FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Fix 7: Add audit logging for role changes
CREATE OR REPLACE FUNCTION audit_role_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM log_security_event(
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
    PERFORM log_security_event(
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
$$;

-- Create trigger for role audit logging
DROP TRIGGER IF EXISTS audit_role_changes_trigger ON user_roles;
CREATE TRIGGER audit_role_changes_trigger
  AFTER INSERT OR DELETE ON user_roles
  FOR EACH ROW
  EXECUTE FUNCTION audit_role_changes();

-- Fix 8: Add session security function
CREATE OR REPLACE FUNCTION check_session_security()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Log session access for monitoring
  PERFORM log_security_event(
    auth.uid(),
    'session_access',
    jsonb_build_object(
      'session_check', true,
      'user_id', auth.uid(),
      'checked_at', now()
    ),
    NULL,
    NULL,
    NULL,
    10
  );
END;
$$;