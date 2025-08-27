import { supabase } from "@/integrations/supabase/client";

/**
 * Job statistics and analytics operations
 */
export class JobStatsQueries {
  /**
   * Get job statistics
   */
  static async getJobStats() {
    const [totalJobs, activeJobs, completedJobs, recentJobs] = await Promise.all([
      supabase.from('jobs').select('*', { count: 'exact', head: true }),
      supabase.from('jobs').select('*', { count: 'exact', head: true }).eq('job_status', 'posted'),
      supabase.from('jobs').select('*', { count: 'exact', head: true }).eq('job_status', 'completed'),
      supabase.from('jobs').select('*', { count: 'exact', head: true })
        .gte('posted_date', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
    ]);

    return {
      total: totalJobs.count || 0,
      active: activeJobs.count || 0,
      completed: completedJobs.count || 0,
      recent_week: recentJobs.count || 0
    };
  }
}