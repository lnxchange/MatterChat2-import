-- Enhanced Phase 3: Security Operations & Monitoring
-- Improved schema based on user feedback

-- Create security_alerts table with enhanced design
CREATE TABLE public.security_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  title TEXT NOT NULL,
  description TEXT,
  alert_details JSONB DEFAULT '{}',
  source_ip INET,
  user_id UUID REFERENCES auth.users(id),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved', 'false_positive')),
  assigned_to UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  resolved_at TIMESTAMP WITH TIME ZONE
);

-- Create security_incidents table
CREATE TABLE public.security_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'contained', 'resolved')),
  incident_type TEXT NOT NULL,
  incident_details JSONB DEFAULT '{}',
  assigned_to UUID REFERENCES auth.users(id),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  resolved_at TIMESTAMP WITH TIME ZONE
);

-- Create incident_timeline table
CREATE TABLE public.incident_timeline (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.security_incidents(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL,
  description TEXT NOT NULL,
  performed_by UUID REFERENCES auth.users(id),
  action_details JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enhanced security_metrics table with improved design
CREATE TABLE public.security_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  metric_type TEXT NOT NULL,
  metric_value NUMERIC NOT NULL,
  metric_data JSONB DEFAULT '{}',
  period_start TIMESTAMP WITH TIME ZONE NOT NULL,
  period_type TEXT NOT NULL CHECK (period_type IN ('hour', 'day', 'week', 'month')),
  recorded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create monitoring_rules table
CREATE TABLE public.monitoring_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_name TEXT NOT NULL,
  rule_type TEXT NOT NULL,
  conditions JSONB NOT NULL,
  actions JSONB NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  is_enabled BOOLEAN DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on all tables
ALTER TABLE public.security_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_timeline ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monitoring_rules ENABLE ROW LEVEL SECURITY;

-- Granular RLS policies for security_alerts
CREATE POLICY "Admins can do everything with security_alerts"
ON public.security_alerts FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Moderators can view security_alerts"
ON public.security_alerts FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'moderator'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Moderators can update security_alerts status"
ON public.security_alerts FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'moderator'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can view their own alerts"
ON public.security_alerts FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Granular RLS policies for security_incidents
CREATE POLICY "Admins can do everything with security_incidents"
ON public.security_incidents FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Moderators can view security_incidents"
ON public.security_incidents FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'moderator'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Moderators can update assigned incidents"
ON public.security_incidents FOR UPDATE
TO authenticated
USING ((has_role(auth.uid(), 'moderator'::app_role) OR has_role(auth.uid(), 'admin'::app_role)) AND (assigned_to = auth.uid() OR created_by = auth.uid()));

CREATE POLICY "Moderators can create incidents"
ON public.security_incidents FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'moderator'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

-- RLS policies for incident_timeline
CREATE POLICY "Users can view timeline for accessible incidents"
ON public.incident_timeline FOR SELECT
TO authenticated
USING (incident_id IN (
  SELECT id FROM public.security_incidents 
  WHERE (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
));

CREATE POLICY "Users can insert timeline entries for accessible incidents"
ON public.incident_timeline FOR INSERT
TO authenticated
WITH CHECK (
  (has_role(auth.uid(), 'moderator'::app_role) OR has_role(auth.uid(), 'admin'::app_role)) AND
  incident_id IN (
    SELECT id FROM public.security_incidents 
    WHERE (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
  )
);

-- RLS policies for security_metrics
CREATE POLICY "Admins and moderators can view security_metrics"
ON public.security_metrics FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

CREATE POLICY "Only admins can modify security_metrics"
ON public.security_metrics FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- RLS policies for monitoring_rules
CREATE POLICY "Admins can do everything with monitoring_rules"
ON public.monitoring_rules FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Moderators can view monitoring_rules"
ON public.monitoring_rules FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'moderator'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

-- Performance indexes
CREATE INDEX idx_security_alerts_severity ON public.security_alerts(severity);
CREATE INDEX idx_security_alerts_status ON public.security_alerts(status);
CREATE INDEX idx_security_alerts_created_at ON public.security_alerts(created_at);
CREATE INDEX idx_security_alerts_user_id ON public.security_alerts(user_id);
CREATE INDEX idx_security_alerts_source_ip ON public.security_alerts(source_ip);

-- GIN indexes for JSONB columns
CREATE INDEX idx_security_alerts_details_gin ON public.security_alerts USING GIN (alert_details);
CREATE INDEX idx_security_incidents_details_gin ON public.security_incidents USING GIN (incident_details);
CREATE INDEX idx_monitoring_rules_conditions_gin ON public.monitoring_rules USING GIN (conditions);

CREATE INDEX idx_security_incidents_severity ON public.security_incidents(severity);
CREATE INDEX idx_security_incidents_status ON public.security_incidents(status);
CREATE INDEX idx_security_incidents_created_at ON public.security_incidents(created_at);
CREATE INDEX idx_security_incidents_assigned_to ON public.security_incidents(assigned_to);

CREATE INDEX idx_incident_timeline_incident_id ON public.incident_timeline(incident_id);
CREATE INDEX idx_incident_timeline_created_at ON public.incident_timeline(created_at);

CREATE INDEX idx_security_metrics_type_period ON public.security_metrics(metric_type, period_start, period_type);
CREATE INDEX idx_security_metrics_period_start ON public.security_metrics(period_start);

CREATE INDEX idx_monitoring_rules_enabled ON public.monitoring_rules(is_enabled);

-- Updated trigger functions with proper search paths
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Enhanced calculate_security_metrics function
CREATE OR REPLACE FUNCTION public.calculate_security_metrics(
  p_period_type TEXT DEFAULT 'hour',
  p_start_time TIMESTAMP WITH TIME ZONE DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  agg_start_time TIMESTAMP WITH TIME ZONE;
  total_events INTEGER;
  high_risk_events INTEGER;
  failed_logins INTEGER;
  active_incidents INTEGER;
  active_alerts INTEGER;
BEGIN
  IF p_start_time IS NULL THEN
    agg_start_time := DATE_TRUNC(p_period_type, NOW());
  ELSE
    agg_start_time := DATE_TRUNC(p_period_type, p_start_time);
  END IF;

  -- Count total security events in the period
  SELECT COUNT(*) INTO total_events
  FROM public.security_logs
  WHERE created_at >= agg_start_time 
    AND created_at < agg_start_time + INTERVAL '1 ' || p_period_type;

  -- Count high-risk events
  SELECT COUNT(*) INTO high_risk_events
  FROM public.security_logs
  WHERE created_at >= agg_start_time 
    AND created_at < agg_start_time + INTERVAL '1 ' || p_period_type
    AND risk_score >= 70;

  -- Count failed login attempts
  SELECT COUNT(*) INTO failed_logins
  FROM public.security_logs
  WHERE created_at >= agg_start_time 
    AND created_at < agg_start_time + INTERVAL '1 ' || p_period_type
    AND event_type IN ('login_failed', 'mfa_authentication_failed');

  -- Count active incidents (snapshot at calculation time)
  SELECT COUNT(*) INTO active_incidents
  FROM public.security_incidents
  WHERE status IN ('open', 'investigating');

  -- Count active alerts (snapshot at calculation time)
  SELECT COUNT(*) INTO active_alerts
  FROM public.security_alerts
  WHERE status IN ('open', 'investigating');

  -- Insert metrics (use INSERT ... ON CONFLICT for upserts)
  INSERT INTO public.security_metrics (metric_type, metric_value, period_start, period_type)
  VALUES
    ('total_events', total_events, agg_start_time, p_period_type),
    ('high_risk_events', high_risk_events, agg_start_time, p_period_type),
    ('failed_logins', failed_logins, agg_start_time, p_period_type),
    ('active_incidents', active_incidents, agg_start_time, p_period_type),
    ('active_alerts', active_alerts, agg_start_time, p_period_type)
  ON CONFLICT DO NOTHING; -- Prevent duplicates if function runs multiple times
END;
$$;

-- Create incident management helper functions
CREATE OR REPLACE FUNCTION public.create_incident_timeline_entry(
  p_incident_id UUID,
  p_action_type TEXT,
  p_description TEXT,
  p_action_details JSONB DEFAULT '{}'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  timeline_id UUID;
BEGIN
  INSERT INTO public.incident_timeline (
    incident_id,
    action_type,
    description,
    performed_by,
    action_details
  ) VALUES (
    p_incident_id,
    p_action_type,
    p_description,
    auth.uid(),
    p_action_details
  ) RETURNING id INTO timeline_id;
  
  RETURN timeline_id;
END;
$$;

-- Function to escalate alerts to incidents
CREATE OR REPLACE FUNCTION public.escalate_alert_to_incident(
  p_alert_id UUID,
  p_incident_title TEXT DEFAULT NULL,
  p_incident_description TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  alert_record RECORD;
  incident_id UUID;
BEGIN
  -- Get alert details
  SELECT * INTO alert_record FROM public.security_alerts WHERE id = p_alert_id;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Alert not found';
  END IF;
  
  -- Create incident
  INSERT INTO public.security_incidents (
    title,
    description,
    severity,
    incident_type,
    incident_details,
    created_by
  ) VALUES (
    COALESCE(p_incident_title, 'Escalated: ' || alert_record.title),
    COALESCE(p_incident_description, alert_record.description),
    alert_record.severity,
    'escalated_alert',
    jsonb_build_object('original_alert_id', p_alert_id) || alert_record.alert_details,
    auth.uid()
  ) RETURNING id INTO incident_id;
  
  -- Update alert status
  UPDATE public.security_alerts 
  SET status = 'resolved', 
      updated_at = NOW(),
      resolved_at = NOW()
  WHERE id = p_alert_id;
  
  -- Create timeline entry
  PERFORM public.create_incident_timeline_entry(
    incident_id,
    'incident_created',
    'Incident created from escalated alert',
    jsonb_build_object('alert_id', p_alert_id)
  );
  
  RETURN incident_id;
END;
$$;

-- Automated cleanup function for old metrics
CREATE OR REPLACE FUNCTION public.cleanup_old_security_metrics()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Keep hourly metrics for 7 days
  DELETE FROM public.security_metrics 
  WHERE period_type = 'hour' 
    AND period_start < NOW() - INTERVAL '7 days';
    
  -- Keep daily metrics for 3 months
  DELETE FROM public.security_metrics 
  WHERE period_type = 'day' 
    AND period_start < NOW() - INTERVAL '3 months';
    
  -- Keep weekly metrics for 1 year
  DELETE FROM public.security_metrics 
  WHERE period_type = 'week' 
    AND period_start < NOW() - INTERVAL '1 year';
    
  -- Keep monthly metrics for 3 years
  DELETE FROM public.security_metrics 
  WHERE period_type = 'month' 
    AND period_start < NOW() - INTERVAL '3 years';
END;
$$;

-- Add updated_at triggers for all tables
CREATE TRIGGER update_security_alerts_updated_at
  BEFORE UPDATE ON public.security_alerts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_security_incidents_updated_at
  BEFORE UPDATE ON public.security_incidents
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_security_metrics_updated_at
  BEFORE UPDATE ON public.security_metrics
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_monitoring_rules_updated_at
  BEFORE UPDATE ON public.monitoring_rules
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Automatically create timeline entries for incident status changes
CREATE OR REPLACE FUNCTION public.track_incident_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- Track status changes
    IF OLD.status != NEW.status THEN
      INSERT INTO public.incident_timeline (
        incident_id,
        action_type,
        description,
        performed_by,
        action_details
      ) VALUES (
        NEW.id,
        'status_changed',
        format('Status changed from %s to %s', OLD.status, NEW.status),
        auth.uid(),
        jsonb_build_object('old_status', OLD.status, 'new_status', NEW.status)
      );
    END IF;
    
    -- Track assignment changes
    IF OLD.assigned_to IS DISTINCT FROM NEW.assigned_to THEN
      INSERT INTO public.incident_timeline (
        incident_id,
        action_type,
        description,
        performed_by,
        action_details
      ) VALUES (
        NEW.id,
        'assignment_changed',
        CASE 
          WHEN NEW.assigned_to IS NULL THEN 'Incident unassigned'
          WHEN OLD.assigned_to IS NULL THEN 'Incident assigned'
          ELSE 'Incident reassigned'
        END,
        auth.uid(),
        jsonb_build_object('old_assigned_to', OLD.assigned_to, 'new_assigned_to', NEW.assigned_to)
      );
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER track_security_incident_changes
  AFTER UPDATE ON public.security_incidents
  FOR EACH ROW
  EXECUTE FUNCTION public.track_incident_changes();