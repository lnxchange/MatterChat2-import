import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { Json } from '@/integrations/supabase/types';

interface SecurityIncident {
  id: string;
  title: string;
  description?: string;
  severity: string;
  status: string;
  incident_type: string;
  incident_details: Record<string, unknown>;
  assigned_to?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
  resolved_at?: string;
}

interface IncidentTimelineEntry {
  id: string;
  incident_id: string;
  action_type: string;
  description: string;
  performed_by?: string;
  action_details: Record<string, unknown>;
  created_at: string;
}

export function useSecurityIncidents() {
  const [incidents, setIncidents] = useState<SecurityIncident[]>([]);
  const [timeline, setTimeline] = useState<Record<string, IncidentTimelineEntry[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const { user } = useAuth();

  const loadIncidents = useCallback(async () => {
    if (!user) return;

    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('security_incidents')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error loading security incidents:', error);
        return;
      }

      setIncidents((data || []).map(incident => ({
        ...incident,
        incident_details: incident.incident_details as unknown as Record<string, unknown>
      })));
    } catch (error) {
      console.error('Error loading security incidents:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  const loadIncidentTimeline = async (incidentId: string) => {
    try {
      const { data, error } = await supabase
        .from('incident_timeline')
        .select('*')
        .eq('incident_id', incidentId)
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Error loading incident timeline:', error);
        return;
      }

        setTimeline(prev => ({
          ...prev,
          [incidentId]: (data || []).map(entry => ({
            ...entry,
            action_details: entry.action_details as unknown as Record<string, unknown>
          }))
        }));
    } catch (error) {
      console.error('Error loading incident timeline:', error);
    }
  };

  const createIncident = async (incidentData: { 
    title: string; 
    incident_type: string; 
    description?: string; 
    severity?: string;
  }) => {
    try {
      const { data, error } = await supabase
        .from('security_incidents')
        .insert({
          title: incidentData.title,
          incident_type: incidentData.incident_type,
          description: incidentData.description,
          severity: incidentData.severity || 'medium',
          created_by: user?.id
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating incident:', error);
        return null;
      }

      loadIncidents();
      return data;
    } catch (error) {
      console.error('Error creating incident:', error);
      return null;
    }
  };

  const updateIncidentStatus = async (incidentId: string, status: SecurityIncident['status']) => {
    try {
      const { error } = await supabase
        .from('security_incidents')
        .update({ 
          status,
          resolved_at: status === 'resolved' ? new Date().toISOString() : null
        })
        .eq('id', incidentId);

      if (error) {
        console.error('Error updating incident status:', error);
        return false;
      }

      loadIncidents();
      return true;
    } catch (error) {
      console.error('Error updating incident status:', error);
      return false;
    }
  };

  const assignIncident = async (incidentId: string, assignedTo: string) => {
    try {
      const { error } = await supabase
        .from('security_incidents')
        .update({ assigned_to: assignedTo })
        .eq('id', incidentId);

      if (error) {
        console.error('Error assigning incident:', error);
        return false;
      }

      loadIncidents();
      return true;
    } catch (error) {
      console.error('Error assigning incident:', error);
      return false;
    }
  };

  const addTimelineEntry = async (
    incidentId: string, 
    actionType: string, 
    description: string, 
    actionDetails: Record<string, unknown> = {}
  ) => {
    try {
      const { error } = await supabase.rpc('create_incident_timeline_entry', {
        p_incident_id: incidentId,
        p_action_type: actionType,
        p_description: description,
        p_action_details: actionDetails as unknown as Json
      });

      if (error) {
        console.error('Error adding timeline entry:', error);
        return false;
      }

      loadIncidentTimeline(incidentId);
      return true;
    } catch (error) {
      console.error('Error adding timeline entry:', error);
      return false;
    }
  };

  useEffect(() => {
    loadIncidents();

    // Set up real-time subscription
    const channel = supabase
      .channel('security_incidents_changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'security_incidents' },
        () => loadIncidents()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, loadIncidents]);

  return {
    incidents,
    timeline,
    isLoading,
    loadIncidents,
    loadIncidentTimeline,
    createIncident,
    updateIncidentStatus,
    assignIncident,
    addTimelineEntry,
  };
}