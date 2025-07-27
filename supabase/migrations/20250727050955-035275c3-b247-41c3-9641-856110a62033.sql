-- Create app_role type if it doesn't exist
DO $$ BEGIN
    CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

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

-- 3. Correct security_logs table access - change from public to authenticated
-- First drop existing policies if any
DROP POLICY IF EXISTS "Users can view their own security logs" ON public.security_logs;

CREATE POLICY "Users can view their own security logs" 
ON public.security_logs 
FOR SELECT 
TO authenticated
USING (user_id = auth.uid());

-- Admin policy for full access
CREATE POLICY "Admins can manage all security logs" 
ON public.security_logs 
FOR ALL 
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- 4. Create audit trail for role changes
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