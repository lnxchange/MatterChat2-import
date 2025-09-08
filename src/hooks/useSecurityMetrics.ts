import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface SecurityMetric {
  id: string;
  metric_type: string;
  metric_value: number;
  metric_data: Record<string, unknown> | null;
  period_start: string;
  period_type: string;
  recorded_at: string;
}

export function useSecurityMetrics() {
  const [metrics, setMetrics] = useState<SecurityMetric[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { user } = useAuth();

  const loadMetrics = useCallback(async () => {
    if (!user) return;

    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('security_metrics')
        .select('*')
        .order('period_start', { ascending: false })
        .limit(100);

      if (error) {
        console.error('Error loading security metrics:', error);
        return;
      }

      setMetrics((data || []).map(metric => ({
        ...metric,
        metric_data: metric.metric_data as unknown as Record<string, unknown>
      })));
    } catch (error) {
      console.error('Error loading security metrics:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  const calculateMetrics = async (periodType: 'hour' | 'day' | 'week' | 'month' = 'hour') => {
    try {
      const { error } = await supabase.rpc('calculate_security_metrics', {
        p_period_type: periodType
      });

      if (error) {
        console.error('Error calculating metrics:', error);
        return;
      }

      // Reload metrics after calculation
      loadMetrics();
    } catch (error) {
      console.error('Error calculating metrics:', error);
    }
  };

  useEffect(() => {
    loadMetrics();

    // Set up real-time subscription
    const channel = supabase
      .channel('security_metrics_changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'security_metrics' },
        () => loadMetrics()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, loadMetrics]);

  return {
    metrics,
    isLoading,
    loadMetrics,
    calculateMetrics,
  };
}