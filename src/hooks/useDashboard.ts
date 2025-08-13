import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

// Hook to fetch the user's posted jobs
export const useMyJobs = (userId: string | undefined) => {
  return useQuery({
    queryKey: ['myJobs', userId],
    queryFn: async () => {
      if (!userId) return null;
      const { data, error } = await supabase
        .from('jobs')
        .select('*')
        .eq('posted_by', userId)
        .order('posted_date', { ascending: false })
        .limit(5);
      if (error) throw new Error(error.message);
      return data;
    },
    enabled: !!userId,
  });
};

// Hook to fetch the user's proposals
export const useMyProposals = (userId: string | undefined) => {
  return useQuery({
    queryKey: ['myProposals', userId],
    queryFn: async () => {
      if (!userId) return null;
      const { data, error } = await supabase
        .from('proposals')
        .select(`
          *,
          jobs (
            job_title,
            practice_area_required
          )
        `)
        .eq('proposing_member_id', userId)
        .order('proposal_date', { ascending: false })
        .limit(5);
      if (error) throw new Error(error.message);
      return data;
    },
    enabled: !!userId,
  });
};

// Hook to fetch recent jobs from other users
export const useRecentJobs = (userId: string | undefined) => {
  return useQuery({
    queryKey: ['recentJobs', userId],
    queryFn: async () => {
      if (!userId) return null;
      const { data, error } = await supabase
        .from('jobs')
        .select('*')
        .neq('posted_by', userId)
        .eq('job_status', 'posted')
        .order('posted_date', { ascending: false })
        .limit(6);
      if (error) throw new Error(error.message);
      return data;
    },
    enabled: !!userId,
  });
};
