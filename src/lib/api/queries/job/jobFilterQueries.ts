import { supabase } from "@/integrations/supabase/client";
import { Job } from "@/types/domains";
import { JobRow } from "@/lib/supabase/type-helpers";

/**
 * Specific job filtering operations
 */
export class JobFilterQueries {
  /**
   * Get jobs posted by a specific user
   */
  static async getJobsByPoster(userId: string, limit?: number): Promise<Job[]> {
    let query = supabase
      .from('jobs')
      .select('*')
      .eq('posted_by', userId)
      .order('posted_date', { ascending: false });

    if (limit) {
      query = query.limit(limit);
    }

    const { data, error } = await query;

    if (error) throw error;
    return (data || []) as Job[];
  }

  /**
   * Get recently posted jobs
   */
  static async getRecentJobs(hours: number = 24, limit: number = 10): Promise<Job[]> {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

    const { data, error } = await supabase
      .from('jobs')
      .select('*')
      .gte('posted_date', since)
      .eq('job_status', 'posted')
      .order('posted_date', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return (data || []) as Job[];
  }

  /**
   * Get jobs by practice area
   */
  static async getJobsByPracticeArea(practiceArea: string, limit?: number): Promise<Job[]> {
    let query = supabase
      .from('jobs')
      .select('*')
      .eq('practice_area_required', practiceArea)
      .eq('job_status', 'posted')
      .order('posted_date', { ascending: false });

    if (limit) {
      query = query.limit(limit);
    }

    const { data, error } = await query;

    if (error) throw error;
    return (data || []) as Job[];
  }

  /**
   * Get jobs approaching deadline
   */
  static async getJobsApproachingDeadline(days: number = 7): Promise<Job[]> {
    const deadline = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

    const { data, error } = await supabase
      .from('jobs')
      .select('*')
      .lte('timeline_deadline', deadline)
      .eq('job_status', 'posted')
      .order('timeline_deadline', { ascending: true });

    if (error) throw error;
    return (data || []) as Job[];
  }
}