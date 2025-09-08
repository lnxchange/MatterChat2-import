import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export type AlertStatus = 'open' | 'investigating' | 'resolved' | 'false_positive';
export type AlertSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface SecurityAlert {
  id: string;
  alert_type: string;
  severity: AlertSeverity;
  title: string;
  description?: string;
  alert_details: Record<string, unknown>;
  source_ip?: unknown; // INET type from Supabase
  user_id?: string;
  status: AlertStatus;
  assigned_to?: string;
  created_at: string;
  updated_at: string;
  resolved_at?: string;
}

export function useSecurityAlerts() {
  const [alerts, setAlerts] = useState<SecurityAlert[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { user } = useAuth();

  const loadAlerts = useCallback(async () => {
    if (!user) return;

    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('security_alerts')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error loading security alerts:', error);
        return;
      }

      setAlerts((data || []) as SecurityAlert[]);
    } catch (error) {
      console.error('Error loading security alerts:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  const updateAlertStatus = async (alertId: string, status: AlertStatus) => {
    try {
      const { error } = await supabase
        .from('security_alerts')
        .update({ 
          status,
          resolved_at: status === 'resolved' ? new Date().toISOString() : null
        })
        .eq('id', alertId);

      if (error) {
        console.error('Error updating alert status:', error);
        return false;
      }

      loadAlerts();
      return true;
    } catch (error) {
      console.error('Error updating alert status:', error);
      return false;
    }
  };

  const assignAlert = async (alertId: string, assignedTo: string) => {
    try {
      const { error } = await supabase
        .from('security_alerts')
        .update({ assigned_to: assignedTo })
        .eq('id', alertId);

      if (error) {
        console.error('Error assigning alert:', error);
        return false;
      }

      loadAlerts();
      return true;
    } catch (error) {
      console.error('Error assigning alert:', error);
      return false;
    }
  };

  const escalateToIncident = async (alertId: string, title?: string, description?: string) => {
    try {
      const { data, error } = await supabase.rpc('escalate_alert_to_incident', {
        p_alert_id: alertId,
        p_incident_title: title,
        p_incident_description: description
      });

      if (error) {
        console.error('Error escalating alert:', error);
        return null;
      }

      loadAlerts();
      return data;
    } catch (error) {
      console.error('Error escalating alert:', error);
      return null;
    }
  };

  useEffect(() => {
    loadAlerts();

    // Set up real-time subscription
    const channel = supabase
      .channel('security_alerts_changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'security_alerts' },
        () => loadAlerts()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, loadAlerts]);

  return {
    alerts,
    isLoading,
    loadAlerts,
    updateAlertStatus,
    assignAlert,
    escalateToIncident,
  };
}