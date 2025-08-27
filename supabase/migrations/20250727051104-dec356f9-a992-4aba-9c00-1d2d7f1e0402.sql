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