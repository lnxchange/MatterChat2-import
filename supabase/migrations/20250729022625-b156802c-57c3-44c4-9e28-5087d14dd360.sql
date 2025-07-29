-- CRITICAL SECURITY FIX: Update overly permissive RLS policies
-- First, check and drop existing policies more carefully

-- Fix 1: Secure user_roles table - EXTREMELY CRITICAL
-- Check what policies exist and drop them
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'user_roles' AND policyname = 'Users can view their own roles') THEN
        DROP POLICY "Users can view their own roles" ON user_roles;
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'user_roles' AND policyname = 'Admins can manage all user roles') THEN
        DROP POLICY "Admins can manage all user roles" ON user_roles;
    END IF;
END $$;

-- Create secure policies for user_roles
CREATE POLICY "Admins can manage all user roles"
ON user_roles FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can view their own roles only"
ON user_roles FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Fix 2: Secure document_audit_log table
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'document_audit_log' AND policyname = 'System can insert audit logs') THEN
        DROP POLICY "System can insert audit logs" ON document_audit_log;
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'document_audit_log' AND policyname = 'Authenticated users can insert audit logs') THEN
        DROP POLICY "Authenticated users can insert audit logs" ON document_audit_log;
    END IF;
END $$;

CREATE POLICY "Authenticated users can insert audit logs"
ON document_audit_log FOR INSERT
TO authenticated
WITH CHECK (performed_by_user_id = auth.uid());

-- Fix 3: Secure jobs table - require authentication
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'jobs' AND policyname = 'Users can view all jobs') THEN
        DROP POLICY "Users can view all jobs" ON jobs;
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'jobs' AND policyname = 'Authenticated users can view jobs') THEN
        DROP POLICY "Authenticated users can view jobs" ON jobs;
    END IF;
END $$;

CREATE POLICY "Authenticated users can view jobs"
ON jobs FOR SELECT
TO authenticated
USING (true);

-- Fix 4: Secure profiles table
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'Users can view all profiles') THEN
        DROP POLICY "Users can view all profiles" ON profiles;
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'Authenticated users can view all profiles') THEN
        DROP POLICY "Authenticated users can view all profiles" ON profiles;
    END IF;
END $$;

CREATE POLICY "Authenticated users can view profiles"
ON profiles FOR SELECT
TO authenticated
USING (true);

-- Fix 5: Secure rate_limits table
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'rate_limits' AND policyname = 'Service can access rate_limits') THEN
        DROP POLICY "Service can access rate_limits" ON rate_limits;
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'rate_limits' AND policyname = 'System functions can access rate_limits') THEN
        DROP POLICY "System functions can access rate_limits" ON rate_limits;
    END IF;
END $$;

-- Keep admin access only for rate_limits
CREATE POLICY "Admin only access to rate_limits"
ON rate_limits FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Fix 6: Add audit logging function for role changes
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

-- Create trigger for role audit logging if it doesn't exist
DROP TRIGGER IF EXISTS audit_role_changes_trigger ON user_roles;
CREATE TRIGGER audit_role_changes_trigger
  AFTER INSERT OR DELETE ON user_roles
  FOR EACH ROW
  EXECUTE FUNCTION audit_role_changes();