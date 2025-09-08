import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';

interface SecurityStatus {
  hasMFA: boolean;
  isMFAVerified: boolean;
  lastSecurityCheck: Date | null;
  riskScore: number;
  sessionsCount: number;
}

interface SecurityEvent {
  id: string;
  event_type: string;
  event_details: Record<string, unknown>;
  ip_address: unknown;
  user_agent: unknown;
  risk_score: number;
  created_at: string;
}

export function useSecurity() {
  const { user, session } = useAuth();
  const [securityStatus, setSecurityStatus] = useState<SecurityStatus>({
    hasMFA: false,
    isMFAVerified: false,
    lastSecurityCheck: null,
    riskScore: 0,
    sessionsCount: 0
  });
  const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const checkMFAStatus = useCallback(async () => {
    if (!user) return;

    try {
      const { data: mfaData, error } = await supabase
        .from('user_mfa')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (!error && mfaData) {
        setSecurityStatus(prev => ({
          ...prev,
          hasMFA: true,
          isMFAVerified: mfaData.is_verified
        }));
      }
    } catch (error) {
      console.error('Error checking MFA status:', error);
    }
  }, [user]);

  const loadSecurityEvents = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('security_logs')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10);

      if (!error && data) {
        setSecurityEvents((data || []).map(event => ({
          ...event,
          event_details: event.event_details as unknown as Record<string, unknown>,
          ip_address: event.ip_address as string | null
        })));
        
        // Calculate risk score from recent events
        const recentEvents = data.filter(event => 
          new Date(event.created_at) > new Date(Date.now() - 24 * 60 * 60 * 1000)
        );
        const riskScore = recentEvents.reduce((sum, event) => sum + event.risk_score, 0);
        
        setSecurityStatus(prev => ({
          ...prev,
          riskScore,
          lastSecurityCheck: new Date()
        }));
      }
    } catch (error) {
      console.error('Error loading security events:', error);
    }
  }, [user]);

  const loadSessionsCount = useCallback(async () => {
    if (!user) return;

    try {
      const { count, error } = await supabase
        .from('user_sessions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_active', true);

      if (!error) {
        setSecurityStatus(prev => ({
          ...prev,
          sessionsCount: count || 0
        }));
      }
    } catch (error) {
      console.error('Error loading sessions count:', error);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      const loadSecurityData = async () => {
        setIsLoading(true);
        await Promise.all([
          checkMFAStatus(),
          loadSecurityEvents(),
          loadSessionsCount()
        ]);
        setIsLoading(false);
      };

      loadSecurityData();
    }
  }, [user, checkMFAStatus, loadSecurityEvents, loadSessionsCount]);

  const checkRateLimit = async (endpoint: string, identifier?: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('rate-limiter', {
        body: {
          identifier: identifier || user?.id || 'anonymous',
          endpoint
        }
      });

      if (error && error.status === 429) {
        throw new Error('Rate limit exceeded. Please try again later.');
      }

      return data;
    } catch (error) {
      console.error('Rate limit check failed:', error);
      throw error;
    }
  };

  const logSecurityEvent = async (
    eventType: string,
    eventDetails: Record<string, unknown>,
    riskScore: number = 0
  ) => {
    if (!user || !session?.access_token) return;

    try {
      await supabase.rpc('log_security_event', {
        _event_type: eventType,
        _event_details: eventDetails as unknown as Json,
        _risk_score: riskScore
      });
    } catch (error) {
      console.error('Error logging security event:', error);
    }
  };

  const revokeAllSessions = async () => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from('user_sessions')
        .update({ is_active: false })
        .eq('user_id', user.id);

      if (!error) {
        await logSecurityEvent('sessions_revoked', { reason: 'user_initiated' }, 0);
        setSecurityStatus(prev => ({ ...prev, sessionsCount: 0 }));
      }
    } catch (error) {
      console.error('Error revoking sessions:', error);
      throw error;
    }
  };

  const disableMFA = async () => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from('user_mfa')
        .delete()
        .eq('user_id', user.id);

      if (!error) {
        await logSecurityEvent('mfa_disabled', { email: user.email }, 20);
        setSecurityStatus(prev => ({
          ...prev,
          hasMFA: false,
          isMFAVerified: false
        }));
      }
    } catch (error) {
      console.error('Error disabling MFA:', error);
      throw error;
    }
  };

  // Set up real-time listeners for security events
  useEffect(() => {
    if (!user) return;

    const securityLogsChannel = supabase
      .channel('security-logs-changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'security_logs',
          filter: `user_id=eq.${user.id}`
        },
        (payload) => {
          setSecurityEvents(prev => [payload.new as SecurityEvent, ...prev.slice(0, 9)]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(securityLogsChannel);
    };
  }, [user]);

  return {
    securityStatus,
    securityEvents,
    isLoading,
    checkMFAStatus,
    loadSecurityEvents,
    checkRateLimit,
    logSecurityEvent,
    revokeAllSessions,
    disableMFA
  };
}