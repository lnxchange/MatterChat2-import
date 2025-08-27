import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { DashboardQueries } from '@/lib/api/queries/job/dashboardQueries';

interface DashboardStats {
  openEngagements: number;
  awaitingResponses: number;
  activeNegotiations: number;
  totalMatters: number;
  loading: boolean;
  profileId: string | null;
}

/**
 * Read-only hook that wraps the same queries used by the main Dashboard
 * to provide normalized KPIs and data slices for Enterprise dashboard
 */
export const useDashboardStats = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({
    openEngagements: 0,
    awaitingResponses: 0,
    activeNegotiations: 0,
    totalMatters: 0,
    loading: true,
    profileId: null
  });

  useEffect(() => {
    if (!user) return;

    let mounted = true;

    const loadStats = async () => {
      try {
        setStats(prev => ({ ...prev, loading: true }));

        // First, resolve profile.id for lawyer-facing queries
        const { data: profile } = await supabase
          .from('profiles')
          .select('id')
          .eq('user_id', user.id)
          .maybeSingle();

        const profileId = profile?.id || null;

        if (!mounted) return;

        // Use the same query logic as Dashboard components
        const [
          jobPostings,
          activeNegotiations,
          matterCount
        ] = await Promise.all([
          // Open engagements (jobs posted by me)
          DashboardQueries.getMyJobPostings(user.id, 100),
          
          // Active negotiations (both as poster and respondent)
          DashboardQueries.getActiveNegotiationsCombined(user.id, 100),
          
          // Matters where I'm involved (both instructing and responding)
          supabase
            .from('matters')
            .select('id', { count: 'exact', head: true })
            .or(`instructing_lawyer_id.eq.${user.id},responding_lawyer_id.eq.${user.id}`)
        ]);

        if (mounted) {
          const openJobs = jobPostings.filter(job => 
            job.job_status === 'posted'
          );

          // Count awaiting responses (negotiations where it's our turn as poster)
          const awaitingCount = activeNegotiations.filter(neg => 
            neg.actor === 'poster' && neg.status === 'submitted'
          ).length;

          setStats({
            openEngagements: openJobs.length,
            awaitingResponses: awaitingCount,
            activeNegotiations: activeNegotiations.length,
            totalMatters: typeof matterCount.count === 'number' ? matterCount.count : 0,
            loading: false,
            profileId
          });
        }
      } catch (error) {
        console.error('Error loading dashboard stats:', error);
        if (mounted) {
          setStats(prev => ({
            ...prev,
            loading: false,
            openEngagements: 0,
            awaitingResponses: 0,
            activeNegotiations: 0,
            totalMatters: 0
          }));
        }
      }
    };

    loadStats();
    return () => { mounted = false };
  }, [user]);

  return stats;
};