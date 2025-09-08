import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { Json } from '@/integrations/supabase/types';

export interface ThreatPattern {
  id: string;
  pattern_name: string;
  pattern_type: 'behavioral' | 'signature' | 'anomaly' | 'statistical';
  pattern_config: Json;
  severity: 'low' | 'medium' | 'high' | 'critical';
  detection_count: number;
  last_detected_at?: string;
  is_active: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface ThreatDetection {
  id: string;
  pattern_id: string;
  detection_data: Record<string, unknown>;
  source_ip?: string;
  user_id?: string;
  confidence_score: number;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  status: 'detected' | 'analyzed' | 'mitigated' | 'false_positive';
  alert_id?: string;
  detected_at: string;
  processed_at?: string;
  pattern?: ThreatPattern;
}

export interface AutomatedResponse {
  id: string;
  rule_id?: string;
  rule_name: string;
  trigger_conditions: Json;
  response_actions: Json;
  is_enabled: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface SecurityTrend {
  metric_name: string;
  current_value: number;
  previous_value: number;
  change_percentage: number;
  trend_direction: 'increasing' | 'decreasing' | 'stable';
}

export function useAdvancedSecurity() {
  const { user } = useAuth();
  const [threatPatterns, setThreatPatterns] = useState<ThreatPattern[]>([]);
  const [threatDetections, setThreatDetections] = useState<ThreatDetection[]>([]);
  const [automatedResponses, setAutomatedResponses] = useState<AutomatedResponse[]>([]);
  const [securityTrends, setSecurityTrends] = useState<SecurityTrend[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load threat patterns
  const loadThreatPatterns = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('threat_patterns')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error loading threat patterns:', error);
        return;
      }

      setThreatPatterns((data || []).map(pattern => ({
        ...pattern,
        pattern_config: pattern.pattern_config as Json,
        pattern_type: pattern.pattern_type as 'behavioral' | 'signature' | 'anomaly' | 'statistical',
        severity: pattern.severity as 'low' | 'medium' | 'high' | 'critical'
      })));
    } catch (error) {
      console.error('Error loading threat patterns:', error);
    }
  }, []);

  // Load threat detections with pattern details
  const loadThreatDetections = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('threat_detections')
        .select(`
          *,
          pattern:threat_patterns(*)
        `)
        .order('detected_at', { ascending: false })
        .limit(100);

      if (error) {
        console.error('Error loading threat detections:', error);
        return;
      }

      setThreatDetections((data || []) as ThreatDetection[]);
    } catch (error) {
      console.error('Error loading threat detections:', error);
    }
  }, []);

  // Load automated responses
  const loadAutomatedResponses = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('automated_responses')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error loading automated responses:', error);
        return;
      }

      setAutomatedResponses((data || []).map(response => ({
        ...response,
        trigger_conditions: response.trigger_conditions as Json,
        response_actions: response.response_actions as Json
      })));
    } catch (error) {
      console.error('Error loading automated responses:', error);
    }
  }, []);

  // Load security trends
  const loadSecurityTrends = useCallback(async (periodHours: number = 24) => {
    try {
      const { data, error } = await supabase.rpc('analyze_security_trends', {
        p_period_hours: periodHours
      });

      if (error) {
        console.error('Error loading security trends:', error);
        return;
      }

      setSecurityTrends((data || []) as SecurityTrend[]);
    } catch (error) {
      console.error('Error loading security trends:', error);
    }
  }, []);

  // Create threat pattern
  const createThreatPattern = async (pattern: Omit<ThreatPattern, 'id' | 'created_at' | 'updated_at' | 'detection_count' | 'created_by'>) => {
    try {
      const { data, error } = await supabase
        .from('threat_patterns')
        .insert([{
          ...pattern,
          pattern_config: pattern.pattern_config as Json,
          created_by: user?.id
        }])
        .select()
        .single();

      if (error) {
        console.error('Error creating threat pattern:', error);
        return null;
      }

      await loadThreatPatterns();
      return data;
    } catch (error) {
      console.error('Error creating threat pattern:', error);
      return null;
    }
  };

  // Update threat pattern
  const updateThreatPattern = async (id: string, updates: Partial<ThreatPattern>) => {
    try {
      const { error } = await supabase
        .from('threat_patterns')
        .update({
          ...updates,
          pattern_config: updates.pattern_config ? updates.pattern_config as Json : undefined
        })
        .eq('id', id);

      if (error) {
        console.error('Error updating threat pattern:', error);
        return false;
      }

      await loadThreatPatterns();
      return true;
    } catch (error) {
      console.error('Error updating threat pattern:', error);
      return false;
    }
  };

  // Process threat detection
  const processThreatDetection = async (
    patternId: string,
    detectionData: Record<string, unknown>,
    sourceIp?: string,
    userId?: string
  ) => {
    try {
      const { data, error } = await supabase.rpc('process_threat_detection', {
        p_pattern_id: patternId,
        p_detection_data: detectionData as Json,
        p_source_ip: sourceIp,
        p_user_id: userId
      });

      if (error) {
        console.error('Error processing threat detection:', error);
        return null;
      }

      await loadThreatDetections();
      return data;
    } catch (error) {
      console.error('Error processing threat detection:', error);
      return null;
    }
  };

  // Update threat detection status
  const updateThreatDetectionStatus = async (
    id: string, 
    status: ThreatDetection['status']
  ) => {
    try {
      const { error } = await supabase
        .from('threat_detections')
        .update({ 
          status,
          processed_at: status !== 'detected' ? new Date().toISOString() : null
        })
        .eq('id', id);

      if (error) {
        console.error('Error updating threat detection status:', error);
        return false;
      }

      await loadThreatDetections();
      return true;
    } catch (error) {
      console.error('Error updating threat detection status:', error);
      return false;
    }
  };

  // Create automated response
  const createAutomatedResponse = async (response: Omit<AutomatedResponse, 'id' | 'created_at' | 'updated_at' | 'created_by'>) => {
    try {
      const { data, error } = await supabase
        .from('automated_responses')
        .insert([{
          ...response,
          trigger_conditions: response.trigger_conditions as Json,
          response_actions: response.response_actions as Json,
          created_by: user?.id
        }])
        .select()
        .single();

      if (error) {
        console.error('Error creating automated response:', error);
        return null;
      }

      await loadAutomatedResponses();
      return data;
    } catch (error) {
      console.error('Error creating automated response:', error);
      return null;
    }
  };

  // Update automated response
  const updateAutomatedResponse = async (id: string, updates: Partial<AutomatedResponse>) => {
    try {
      const { error } = await supabase
        .from('automated_responses')
        .update({
          ...updates,
          trigger_conditions: updates.trigger_conditions ? updates.trigger_conditions as Json : undefined,
          response_actions: updates.response_actions ? updates.response_actions as Json : undefined
        })
        .eq('id', id);

      if (error) {
        console.error('Error updating automated response:', error);
        return false;
      }

      await loadAutomatedResponses();
      return true;
    } catch (error) {
      console.error('Error updating automated response:', error);
      return false;
    }
  };

  // Trigger automated response for alert
  const triggerAutomatedResponse = async (alertId: string) => {
    try {
      const { data, error } = await supabase.rpc('trigger_automated_response', {
        p_alert_id: alertId
      });

      if (error) {
        console.error('Error triggering automated response:', error);
        return false;
      }

      return data;
    } catch (error) {
      console.error('Error triggering automated response:', error);
      return false;
    }
  };

  // Load all data
  const loadAllData = useCallback(async () => {
    setIsLoading(true);
    try {
      await Promise.all([
        loadThreatPatterns(),
        loadThreatDetections(),
        loadAutomatedResponses(),
        loadSecurityTrends()
      ]);
    } finally {
      setIsLoading(false);
    }
  }, [loadThreatPatterns, loadThreatDetections, loadAutomatedResponses, loadSecurityTrends]);

  useEffect(() => {
    if (user) {
      loadAllData();
    }
  }, [user, loadAllData]);

  // Set up real-time subscriptions
  useEffect(() => {
    if (!user) return;

    const threatPatternsChannel = supabase
      .channel('threat_patterns_changes')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'threat_patterns'
      }, () => {
        loadThreatPatterns();
      })
      .subscribe();

    const threatDetectionsChannel = supabase
      .channel('threat_detections_changes')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'threat_detections'
      }, () => {
        loadThreatDetections();
      })
      .subscribe();

    const automatedResponsesChannel = supabase
      .channel('automated_responses_changes')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'automated_responses'
      }, () => {
        loadAutomatedResponses();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(threatPatternsChannel);
      supabase.removeChannel(threatDetectionsChannel);
      supabase.removeChannel(automatedResponsesChannel);
    };
  }, [user, loadThreatPatterns, loadThreatDetections, loadAutomatedResponses]);

  return {
    threatPatterns,
    threatDetections,
    automatedResponses,
    securityTrends,
    isLoading,
    createThreatPattern,
    updateThreatPattern,
    processThreatDetection,
    updateThreatDetectionStatus,
    createAutomatedResponse,
    updateAutomatedResponse,
    triggerAutomatedResponse,
    loadSecurityTrends,
    refreshData: loadAllData
  };
}