-- Fix SQL injection vulnerabilities in existing functions by adding SECURITY DEFINER SET search_path = ''

-- Fix handle_new_user function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  INSERT INTO public.profiles (user_id, email, first_name, last_name)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data ->> 'first_name',
    NEW.raw_user_meta_data ->> 'last_name'
  );
  RETURN NEW;
END;
$function$;

-- Fix handle_job_distribution function
CREATE OR REPLACE FUNCTION public.handle_job_distribution()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  job_record RECORD;
  poster_profile RECORD;
BEGIN
  -- Get job details
  SELECT * INTO job_record FROM public.jobs WHERE id = NEW.job_id;
  
  -- Get poster profile
  SELECT * INTO poster_profile FROM public.profiles WHERE user_id = job_record.posted_by;
  
  -- Create notification for the member who received the job
  INSERT INTO public.notifications (
    user_id,
    type,
    title,
    content,
    related_id
  ) VALUES (
    NEW.member_id,
    'job_opportunity',
    'New Job Opportunity',
    format('You have received a new job opportunity: %s from %s %s', 
           job_record.job_title, 
           COALESCE(poster_profile.first_name, ''), 
           COALESCE(poster_profile.last_name, '')),
    NEW.job_id
  );
  
  RETURN NEW;
END;
$function$;

-- Fix handle_new_message function
CREATE OR REPLACE FUNCTION public.handle_new_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  thread_id UUID;
  sender_profile RECORD;
BEGIN
  -- Find or create thread between participants with the same subject
  SELECT id INTO thread_id
  FROM public.message_threads
  WHERE ((participant_1_id = NEW.sender_id AND participant_2_id = NEW.recipient_id)
     OR (participant_1_id = NEW.recipient_id AND participant_2_id = NEW.sender_id))
    AND subject = COALESCE(NEW.subject, '');
  
  IF thread_id IS NULL THEN
    INSERT INTO public.message_threads (
      participant_1_id, 
      participant_2_id, 
      subject,
      last_message_id, 
      last_activity
    )
    VALUES (
      LEAST(NEW.sender_id, NEW.recipient_id),
      GREATEST(NEW.sender_id, NEW.recipient_id),
      COALESCE(NEW.subject, ''),
      NEW.id, 
      NEW.created_at
    )
    RETURNING id INTO thread_id;
  ELSE
    UPDATE public.message_threads
    SET last_message_id = NEW.id, 
        last_activity = NEW.created_at,
        updated_at = NOW()
    WHERE id = thread_id;
  END IF;
  
  -- Get sender profile for notification
  SELECT * INTO sender_profile FROM public.profiles WHERE user_id = NEW.sender_id;
  
  -- Create notification for the recipient
  INSERT INTO public.notifications (
    user_id,
    type,
    title,
    content,
    related_id
  ) 
  SELECT 
    profiles.id,
    'new_message',
    'New Message',
    format('You have received a new message from %s %s: %s', 
           COALESCE(sender_profile.first_name, ''), 
           COALESCE(sender_profile.last_name, ''),
           COALESCE(NEW.subject, 'Message')),
    NEW.id
  FROM public.profiles 
  WHERE user_id = NEW.recipient_id;
  
  RETURN NEW;
END;
$function$;

-- Fix auto_cancel_expired_jobs function
CREATE OR REPLACE FUNCTION public.auto_cancel_expired_jobs()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  UPDATE public.jobs 
  SET job_status = 'cancelled'
  WHERE timeout_date IS NOT NULL 
    AND timeout_date < now() 
    AND job_status = 'posted';
    
  -- Log how many jobs were cancelled
  RAISE NOTICE 'Auto-cancelled expired jobs at %', now();
END;
$function$;

-- Create user_mfa table for TOTP secrets
CREATE TABLE public.user_mfa (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  secret_key TEXT NOT NULL,
  is_verified BOOLEAN DEFAULT FALSE,
  backup_codes TEXT[],
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  verified_at TIMESTAMP WITH TIME ZONE,
  last_used_at TIMESTAMP WITH TIME ZONE,
  UNIQUE(user_id)
);

-- Enable RLS on user_mfa table
ALTER TABLE public.user_mfa ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for user_mfa
CREATE POLICY "Users can manage their own MFA settings"
ON public.user_mfa
FOR ALL
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Create security_logs table for comprehensive audit logging
CREATE TABLE public.security_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  event_details JSONB NOT NULL,
  ip_address INET,
  user_agent TEXT,
  session_id TEXT,
  risk_score INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  hash_chain TEXT -- For integrity verification
);

-- Enable RLS on security_logs table
ALTER TABLE public.security_logs ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for security_logs (admin only access)
CREATE POLICY "Only admins can view security logs"
ON public.security_logs
FOR SELECT
USING (
  user_id IN (
    SELECT user_id FROM public.profiles 
    WHERE id IN (
      SELECT user_id FROM public.user_roles 
      WHERE role = 'admin'
    )
  )
);

-- Create user_roles table for RBAC
CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  assigned_by UUID REFERENCES auth.users(id),
  assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, role)
);

-- Enable RLS on user_roles table
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Create security definer function to check user roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Create function to get current user role
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS app_role
LANGUAGE SQL
STABLE
SECURITY DEFINER SET search_path = ''
AS $$
  SELECT role
  FROM public.user_roles
  WHERE user_id = auth.uid()
  ORDER BY 
    CASE role
      WHEN 'admin' THEN 1
      WHEN 'moderator' THEN 2
      WHEN 'user' THEN 3
    END
  LIMIT 1
$$;

-- Create RLS policies for user_roles
CREATE POLICY "Users can view their own roles"
ON public.user_roles
FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "Admins can manage all roles"
ON public.user_roles
FOR ALL
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Create rate_limits table for API rate limiting
CREATE TABLE public.rate_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier TEXT NOT NULL, -- IP address or user ID
  endpoint TEXT NOT NULL,
  request_count INTEGER DEFAULT 1,
  window_start TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  window_duration INTERVAL DEFAULT '1 hour',
  max_requests INTEGER DEFAULT 100,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(identifier, endpoint, window_start)
);

-- Create index for efficient rate limit lookups
CREATE INDEX idx_rate_limits_lookup ON public.rate_limits(identifier, endpoint, window_start);

-- Create function to clean up old rate limit records
CREATE OR REPLACE FUNCTION public.cleanup_rate_limits()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.rate_limits 
  WHERE window_start + window_duration < NOW();
END;
$$;

-- Create user_sessions table for session management
CREATE TABLE public.user_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_token TEXT NOT NULL UNIQUE,
  ip_address INET,
  user_agent TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  last_activity TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  mfa_verified BOOLEAN DEFAULT FALSE
);

-- Enable RLS on user_sessions table
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for user_sessions
CREATE POLICY "Users can manage their own sessions"
ON public.user_sessions
FOR ALL
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Create indexes for performance
CREATE INDEX idx_user_sessions_user_id ON public.user_sessions(user_id);
CREATE INDEX idx_user_sessions_token ON public.user_sessions(session_token);
CREATE INDEX idx_user_sessions_active ON public.user_sessions(user_id, is_active);

-- Create function to log security events
CREATE OR REPLACE FUNCTION public.log_security_event(
  _user_id UUID,
  _event_type TEXT,
  _event_details JSONB,
  _ip_address INET DEFAULT NULL,
  _user_agent TEXT DEFAULT NULL,
  _session_id TEXT DEFAULT NULL,
  _risk_score INTEGER DEFAULT 0
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  log_id UUID;
  previous_hash TEXT;
BEGIN
  -- Get the hash of the last log entry for chaining
  SELECT hash_chain INTO previous_hash
  FROM public.security_logs
  ORDER BY created_at DESC
  LIMIT 1;
  
  -- Insert new log entry
  INSERT INTO public.security_logs (
    user_id,
    event_type,
    event_details,
    ip_address,
    user_agent,
    session_id,
    risk_score,
    hash_chain
  ) VALUES (
    _user_id,
    _event_type,
    _event_details,
    _ip_address,
    _user_agent,
    _session_id,
    _risk_score,
    encode(sha256((COALESCE(previous_hash, '') || _event_type || _event_details::text || NOW()::text)::bytea), 'hex')
  )
  RETURNING id INTO log_id;
  
  RETURN log_id;
END;
$$;