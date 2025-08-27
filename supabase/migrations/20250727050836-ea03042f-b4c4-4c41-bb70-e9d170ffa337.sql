-- Phase 1: Critical Database Security Fixes

-- 1. Enable RLS on rate_limits table and add proper policies
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- Admin-only policy for rate_limits management
CREATE POLICY "Admins can manage rate_limits" 
ON public.rate_limits 
FOR ALL 
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Service role policy for rate limiting functionality
CREATE POLICY "Service can access rate_limits" 
ON public.rate_limits 
FOR ALL 
TO service_role
USING (true)
WITH CHECK (true);

-- 2. Fix notifications table security - restrict INSERT policy
DROP POLICY IF EXISTS "Users can create notifications" ON public.notifications;

CREATE POLICY "System can create notifications" 
ON public.notifications 
FOR INSERT 
WITH CHECK (
  -- Only allow system/admin to create notifications, or notifications for current user
  has_role(auth.uid(), 'admin'::app_role) OR
  user_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
);

-- 3. Correct security_logs table access
DROP POLICY IF EXISTS "Users can view their own security logs" ON public.security_logs;

CREATE POLICY "Users can view their own security logs" 
ON public.security_logs 
FOR SELECT 
TO authenticated
USING (user_id = auth.uid());

-- Keep admin policy for full access
CREATE POLICY "Admins can manage all security logs" 
ON public.security_logs 
FOR ALL 
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- 4. Strengthen role management - add audit trail
CREATE TABLE IF NOT EXISTS public.role_changes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  old_role app_role,
  new_role app_role NOT NULL,
  changed_by UUID NOT NULL,
  change_reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

ALTER TABLE public.role_changes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view role changes" 
ON public.role_changes 
FOR SELECT 
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "System can log role changes" 
ON public.role_changes 
FOR INSERT 
TO authenticated
WITH CHECK (true);

-- Create improved role assignment function with validation
CREATE OR REPLACE FUNCTION public.assign_user_role(
  target_user_id UUID,
  new_role app_role,
  change_reason TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  current_user_role app_role;
  old_role app_role;
  assigner_id UUID;
BEGIN
  -- Get the current user's ID
  assigner_id := auth.uid();
  
  -- Check if the assigner is an admin
  IF NOT has_role(assigner_id, 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins can assign roles';
  END IF;
  
  -- Prevent self-privilege escalation beyond current level
  SELECT get_current_user_role() INTO current_user_role;
  IF assigner_id = target_user_id AND new_role = 'admin'::app_role THEN
    RAISE EXCEPTION 'Cannot assign admin role to self';
  END IF;
  
  -- Get current role
  SELECT role INTO old_role 
  FROM public.user_roles 
  WHERE user_id = target_user_id 
  LIMIT 1;
  
  -- Update or insert role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (target_user_id, new_role)
  ON CONFLICT (user_id, role) DO NOTHING;
  
  -- Remove old roles if different
  IF old_role IS NOT NULL AND old_role != new_role THEN
    DELETE FROM public.user_roles 
    WHERE user_id = target_user_id AND role = old_role;
  END IF;
  
  -- Log the change
  INSERT INTO public.role_changes (
    user_id, old_role, new_role, changed_by, change_reason
  ) VALUES (
    target_user_id, old_role, new_role, assigner_id, change_reason
  );
  
  -- Log security event
  PERFORM log_security_event(
    target_user_id,
    'role_changed',
    jsonb_build_object(
      'old_role', old_role,
      'new_role', new_role,
      'changed_by', assigner_id,
      'reason', change_reason
    ),
    NULL,
    NULL,
    NULL,
    CASE 
      WHEN new_role = 'admin' THEN 80
      WHEN new_role = 'moderator' THEN 40
      ELSE 20
    END
  );
  
  RETURN TRUE;
END;
$$;