-- Phase 4: Advanced Security Features & Automation

-- Create automated_responses table for security automation
CREATE TABLE public.automated_responses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  rule_id UUID REFERENCES public.monitoring_rules(id) ON DELETE CASCADE,
  rule_name TEXT NOT NULL,
  trigger_conditions JSONB NOT NULL DEFAULT '{}',
  response_actions JSONB NOT NULL DEFAULT '{}',
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create threat_patterns table for threat intelligence
CREATE TABLE public.threat_patterns (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  pattern_name TEXT NOT NULL,
  pattern_type TEXT NOT NULL CHECK (pattern_type IN ('behavioral', 'signature', 'anomaly', 'statistical')),
  pattern_config JSONB NOT NULL DEFAULT '{}',
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  detection_count INTEGER NOT NULL DEFAULT 0,
  last_detected_at TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create threat_detections table for storing detected threats
CREATE TABLE public.threat_detections (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  pattern_id UUID REFERENCES public.threat_patterns(id) ON DELETE CASCADE,
  detection_data JSONB NOT NULL DEFAULT '{}',
  source_ip INET,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  confidence_score NUMERIC(3,2) CHECK (confidence_score >= 0.00 AND confidence_score <= 1.00),
  risk_level TEXT CHECK (risk_level IN ('low', 'medium', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'detected' CHECK (status IN ('detected', 'analyzed', 'mitigated', 'false_positive')),
  alert_id UUID REFERENCES public.security_alerts(id) ON DELETE SET NULL,
  detected_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  processed_at TIMESTAMP WITH TIME ZONE
);

-- Create security_dashboards table for custom security dashboards
CREATE TABLE public.security_dashboards (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  dashboard_name TEXT NOT NULL,
  dashboard_config JSONB NOT NULL DEFAULT '{}',
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create security_notifications table for alert notifications
CREATE TABLE public.security_notifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  notification_type TEXT NOT NULL CHECK (notification_type IN ('email', 'sms', 'webhook', 'in_app')),
  recipient_info JSONB NOT NULL DEFAULT '{}',
  message_content TEXT NOT NULL,
  priority TEXT NOT NULL CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'delivered')),
  related_alert_id UUID REFERENCES public.security_alerts(id) ON DELETE SET NULL,
  related_incident_id UUID REFERENCES public.security_incidents(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  sent_at TIMESTAMP WITH TIME ZONE
);

-- Enable RLS on all new tables
ALTER TABLE public.automated_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.threat_patterns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.threat_detections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_dashboards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_notifications ENABLE ROW LEVEL SECURITY;

-- Create indexes for performance optimization
CREATE INDEX IF NOT EXISTS idx_automated_responses_rule_id ON public.automated_responses(rule_id);
CREATE INDEX IF NOT EXISTS idx_automated_responses_is_enabled ON public.automated_responses(is_enabled);
CREATE INDEX IF NOT EXISTS idx_automated_responses_created_by ON public.automated_responses(created_by);
CREATE INDEX IF NOT EXISTS idx_automated_responses_trigger_conditions ON public.automated_responses USING GIN(trigger_conditions);
CREATE INDEX IF NOT EXISTS idx_automated_responses_response_actions ON public.automated_responses USING GIN(response_actions);

CREATE INDEX IF NOT EXISTS idx_threat_patterns_pattern_type ON public.threat_patterns(pattern_type);
CREATE INDEX IF NOT EXISTS idx_threat_patterns_severity ON public.threat_patterns(severity);
CREATE INDEX IF NOT EXISTS idx_threat_patterns_is_active ON public.threat_patterns(is_active);
CREATE INDEX IF NOT EXISTS idx_threat_patterns_created_by ON public.threat_patterns(created_by);
CREATE INDEX IF NOT EXISTS idx_threat_patterns_pattern_config ON public.threat_patterns USING GIN(pattern_config);

CREATE INDEX IF NOT EXISTS idx_threat_detections_pattern_id ON public.threat_detections(pattern_id);
CREATE INDEX IF NOT EXISTS idx_threat_detections_user_id ON public.threat_detections(user_id);
CREATE INDEX IF NOT EXISTS idx_threat_detections_source_ip ON public.threat_detections(source_ip);
CREATE INDEX IF NOT EXISTS idx_threat_detections_risk_level ON public.threat_detections(risk_level);
CREATE INDEX IF NOT EXISTS idx_threat_detections_status ON public.threat_detections(status);
CREATE INDEX IF NOT EXISTS idx_threat_detections_alert_id ON public.threat_detections(alert_id);
CREATE INDEX IF NOT EXISTS idx_threat_detections_detected_at ON public.threat_detections(detected_at);
CREATE INDEX IF NOT EXISTS idx_threat_detections_detection_data ON public.threat_detections USING GIN(detection_data);

CREATE INDEX IF NOT EXISTS idx_security_dashboards_user_id ON public.security_dashboards(user_id);
CREATE INDEX IF NOT EXISTS idx_security_dashboards_is_default ON public.security_dashboards(is_default);
CREATE INDEX IF NOT EXISTS idx_security_dashboards_dashboard_config ON public.security_dashboards USING GIN(dashboard_config);

CREATE INDEX IF NOT EXISTS idx_security_notifications_notification_type ON public.security_notifications(notification_type);
CREATE INDEX IF NOT EXISTS idx_security_notifications_priority ON public.security_notifications(priority);
CREATE INDEX IF NOT EXISTS idx_security_notifications_status ON public.security_notifications(status);
CREATE INDEX IF NOT EXISTS idx_security_notifications_related_alert_id ON public.security_notifications(related_alert_id);
CREATE INDEX IF NOT EXISTS idx_security_notifications_related_incident_id ON public.security_notifications(related_incident_id);

-- Create RLS policies for automated_responses
CREATE POLICY "Admins can do everything with automated_responses"
ON public.automated_responses
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Moderators can view automated_responses"
ON public.automated_responses
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'moderator'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can view their own automated_responses"
ON public.automated_responses
FOR SELECT
TO authenticated
USING (created_by = auth.uid());

-- Create RLS policies for threat_patterns
CREATE POLICY "Admins can do everything with threat_patterns"
ON public.threat_patterns
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Moderators can view threat_patterns"
ON public.threat_patterns
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'moderator'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can view their own threat_patterns"
ON public.threat_patterns
FOR SELECT
TO authenticated
USING (created_by = auth.uid());

-- Create RLS policies for threat_detections
CREATE POLICY "Admins can do everything with threat_detections"
ON public.threat_detections
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Moderators can view threat_detections"
ON public.threat_detections
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'moderator'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Moderators can update threat_detections status"
ON public.threat_detections
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'moderator'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

-- Create RLS policies for security_dashboards
CREATE POLICY "Users can manage their own dashboards"
ON public.security_dashboards
FOR ALL
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can view all dashboards"
ON public.security_dashboards
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create RLS policies for security_notifications
CREATE POLICY "Admins can do everything with security_notifications"
ON public.security_notifications
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Moderators can view security_notifications"
ON public.security_notifications
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'moderator'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

-- Add updated_at triggers
CREATE TRIGGER update_automated_responses_updated_at
BEFORE UPDATE ON public.automated_responses
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_threat_patterns_updated_at
BEFORE UPDATE ON public.threat_patterns
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_security_dashboards_updated_at
BEFORE UPDATE ON public.security_dashboards
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create advanced security functions

-- Function to process threat detections and create alerts
CREATE OR REPLACE FUNCTION public.process_threat_detection(
  p_pattern_id UUID,
  p_detection_data JSONB,
  p_source_ip INET DEFAULT NULL,
  p_user_id UUID DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  detection_id UUID;
  pattern_record RECORD;
  confidence_score NUMERIC(3,2);
  risk_level TEXT;
  should_create_alert BOOLEAN := false;
  alert_id UUID;
BEGIN
  -- Get pattern details
  SELECT * INTO pattern_record FROM public.threat_patterns WHERE id = p_pattern_id;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Threat pattern not found: %', p_pattern_id;
  END IF;
  
  -- Calculate confidence score based on pattern config and detection data
  confidence_score := COALESCE((p_detection_data->>'confidence_score')::NUMERIC(3,2), 0.75);
  
  -- Determine risk level based on confidence and pattern severity
  IF confidence_score >= 0.90 AND pattern_record.severity IN ('high', 'critical') THEN
    risk_level := 'critical';
    should_create_alert := true;
  ELSIF confidence_score >= 0.80 AND pattern_record.severity IN ('medium', 'high', 'critical') THEN
    risk_level := 'high';
    should_create_alert := true;
  ELSIF confidence_score >= 0.60 THEN
    risk_level := 'medium';
    should_create_alert := (pattern_record.severity IN ('high', 'critical'));
  ELSE
    risk_level := 'low';
  END IF;
  
  -- Insert threat detection
  INSERT INTO public.threat_detections (
    pattern_id,
    detection_data,
    source_ip,
    user_id,
    confidence_score,
    risk_level,
    status
  ) VALUES (
    p_pattern_id,
    p_detection_data,
    p_source_ip,
    p_user_id,
    confidence_score,
    risk_level,
    'detected'
  ) RETURNING id INTO detection_id;
  
  -- Update pattern statistics
  UPDATE public.threat_patterns 
  SET detection_count = detection_count + 1, 
      last_detected_at = NOW(),
      updated_at = NOW()
  WHERE id = p_pattern_id;
  
  -- Create security alert if threshold met
  IF should_create_alert THEN
    INSERT INTO public.security_alerts (
      alert_type,
      severity,
      title,
      description,
      alert_details,
      source_ip,
      user_id,
      status
    ) VALUES (
      'threat_detection',
      risk_level,
      format('Threat Pattern Detection: %s', pattern_record.pattern_name),
      format('Pattern "%s" detected with %s confidence (%s%%)', 
             pattern_record.pattern_name, 
             risk_level, 
             (confidence_score * 100)::INTEGER),
      jsonb_build_object(
        'detection_id', detection_id,
        'pattern_id', p_pattern_id,
        'pattern_name', pattern_record.pattern_name,
        'confidence_score', confidence_score,
        'detection_data', p_detection_data
      ),
      p_source_ip,
      p_user_id,
      'open'
    ) RETURNING id INTO alert_id;
    
    -- Link alert to detection
    UPDATE public.threat_detections 
    SET alert_id = alert_id,
        processed_at = NOW()
    WHERE id = detection_id;
  END IF;
  
  RETURN detection_id;
END;
$$;

-- Function to trigger automated responses
CREATE OR REPLACE FUNCTION public.trigger_automated_response(
  p_alert_id UUID
) RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  alert_record RECORD;
  response_record RECORD;
  response_cursor CURSOR FOR 
    SELECT * FROM public.automated_responses 
    WHERE is_enabled = true 
    AND (trigger_conditions->>'alert_type' = alert_record.alert_type OR trigger_conditions->>'alert_type' IS NULL)
    AND (trigger_conditions->>'severity' = alert_record.severity OR trigger_conditions->>'severity' IS NULL);
BEGIN
  -- Get alert details
  SELECT * INTO alert_record FROM public.security_alerts WHERE id = p_alert_id;
  
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  
  -- Process matching automated responses
  FOR response_record IN response_cursor LOOP
    -- Log the automated response execution
    PERFORM public.log_security_event(
      auth.uid(),
      'automated_response_triggered',
      jsonb_build_object(
        'alert_id', p_alert_id,
        'response_id', response_record.id,
        'response_name', response_record.rule_name,
        'actions', response_record.response_actions
      ),
      alert_record.source_ip::INET,
      NULL,
      NULL,
      50 -- medium risk for automation events
    );
  END LOOP;
  
  RETURN true;
END;
$$;

-- Function to analyze security trends
CREATE OR REPLACE FUNCTION public.analyze_security_trends(
  p_period_hours INTEGER DEFAULT 24
) RETURNS TABLE(
  metric_name TEXT,
  current_value NUMERIC,
  previous_value NUMERIC,
  change_percentage NUMERIC,
  trend_direction TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  current_start TIMESTAMP WITH TIME ZONE;
  previous_start TIMESTAMP WITH TIME ZONE;
  current_alerts INTEGER;
  previous_alerts INTEGER;
  current_incidents INTEGER;
  previous_incidents INTEGER;
  current_detections INTEGER;
  previous_detections INTEGER;
BEGIN
  current_start := NOW() - INTERVAL '1 hour' * p_period_hours;
  previous_start := current_start - INTERVAL '1 hour' * p_period_hours;
  
  -- Count current period alerts
  SELECT COUNT(*) INTO current_alerts
  FROM public.security_alerts
  WHERE created_at >= current_start;
  
  -- Count previous period alerts
  SELECT COUNT(*) INTO previous_alerts
  FROM public.security_alerts
  WHERE created_at >= previous_start AND created_at < current_start;
  
  -- Count current period incidents
  SELECT COUNT(*) INTO current_incidents
  FROM public.security_incidents
  WHERE created_at >= current_start;
  
  -- Count previous period incidents
  SELECT COUNT(*) INTO previous_incidents
  FROM public.security_incidents
  WHERE created_at >= previous_start AND created_at < current_start;
  
  -- Count current period detections
  SELECT COUNT(*) INTO current_detections
  FROM public.threat_detections
  WHERE detected_at >= current_start;
  
  -- Count previous period detections
  SELECT COUNT(*) INTO previous_detections
  FROM public.threat_detections
  WHERE detected_at >= previous_start AND detected_at < current_start;
  
  -- Return trends
  RETURN QUERY
  SELECT 
    'alerts'::TEXT,
    current_alerts::NUMERIC,
    previous_alerts::NUMERIC,
    CASE 
      WHEN previous_alerts = 0 THEN 
        CASE WHEN current_alerts = 0 THEN 0 ELSE 100 END
      ELSE ((current_alerts - previous_alerts)::NUMERIC / previous_alerts * 100)
    END,
    CASE 
      WHEN current_alerts > previous_alerts THEN 'increasing'
      WHEN current_alerts < previous_alerts THEN 'decreasing'
      ELSE 'stable'
    END::TEXT
  
  UNION ALL
  
  SELECT 
    'incidents'::TEXT,
    current_incidents::NUMERIC,
    previous_incidents::NUMERIC,
    CASE 
      WHEN previous_incidents = 0 THEN 
        CASE WHEN current_incidents = 0 THEN 0 ELSE 100 END
      ELSE ((current_incidents - previous_incidents)::NUMERIC / previous_incidents * 100)
    END,
    CASE 
      WHEN current_incidents > previous_incidents THEN 'increasing'
      WHEN current_incidents < previous_incidents THEN 'decreasing'
      ELSE 'stable'
    END::TEXT
  
  UNION ALL
  
  SELECT 
    'threat_detections'::TEXT,
    current_detections::NUMERIC,
    previous_detections::NUMERIC,
    CASE 
      WHEN previous_detections = 0 THEN 
        CASE WHEN current_detections = 0 THEN 0 ELSE 100 END
      ELSE ((current_detections - previous_detections)::NUMERIC / previous_detections * 100)
    END,
    CASE 
      WHEN current_detections > previous_detections THEN 'increasing'
      WHEN current_detections < previous_detections THEN 'decreasing'
      ELSE 'stable'
    END::TEXT;
END;
$$;