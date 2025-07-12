import { supabase } from "@/integrations/supabase/client";
import { 
  Job, 
  CreateJobRequest, 
  UpdateJobRequest, 
  JobWithPoster,
  JobSearchCriteria,
  PaginatedResponse 
} from "@/types/domains";

export class JobQueries {
  
  /**
   * Get all jobs with optional filters
   */
  static async getJobs(criteria?: JobSearchCriteria): Promise<PaginatedResponse<Job>> {
    let query = supabase
      .from('jobs')
      .select('*', { count: 'exact' });

    // Apply filters
    if (criteria?.practice_area) {
      query = query.eq('practice_area_required', criteria.practice_area);
    }

    if (criteria?.urgency_level?.length) {
      query = query.in('urgency_level', criteria.urgency_level);
    }

    if (criteria?.matter_complexity?.length) {
      query = query.in('matter_complexity', criteria.matter_complexity);
    }

    if (criteria?.status?.length) {
      query = query.in('job_status', criteria.status);
    }

    if (criteria?.budget_min) {
      query = query.gte('budget_range_min', criteria.budget_min);
    }

    if (criteria?.budget_max) {
      query = query.lte('budget_range_max', criteria.budget_max);
    }

    if (criteria?.posted_after) {
      query = query.gte('posted_date', criteria.posted_after);
    }

    if (criteria?.posted_before) {
      query = query.lte('posted_date', criteria.posted_before);
    }

    // Text search
    if (criteria?.query) {
      query = query.or(`job_title.ilike.%${criteria.query}%,job_description.ilike.%${criteria.query}%`);
    }

    // Sorting
    const sortBy = criteria?.sort_by || 'posted_date';
    const sortOrder = criteria?.sort_order || 'desc';
    query = query.order(sortBy, { ascending: sortOrder === 'asc' });

    // Pagination
    const limit = criteria?.limit || 20;
    const offset = criteria?.offset || 0;
    query = query.range(offset, offset + limit - 1);

    const { data, error, count } = await query;

    if (error) throw error;

    return {
      data: data || [],
      total: count || 0,
      page: Math.floor(offset / limit) + 1,
      limit,
      has_more: (count || 0) > offset + limit
    };
  }

  /**
   * Get job by ID
   */
  static async getJobById(id: string): Promise<Job | null> {
    const { data, error } = await supabase
      .from('jobs')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null; // Not found
      throw error;
    }

    return data;
  }

  /**
   * Get job with poster information
   */
  static async getJobWithPoster(id: string): Promise<JobWithPoster | null> {
    const { data, error } = await supabase
      .from('jobs')
      .select(`
        *,
        poster:profiles!jobs_posted_by_fkey(
          id,
          first_name,
          last_name,
          practice_name,
          email
        )
      `)
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      throw error;
    }

    return data as any; // Temporary fix for type compatibility
  }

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
    return data || [];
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
    return data || [];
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
    return data || [];
  }

  /**
   * Search jobs with full-text search
   */
  static async searchJobs(searchTerm: string, limit: number = 20): Promise<Job[]> {
    const { data, error } = await supabase
      .from('jobs')
      .select('*')
      .or(`job_title.ilike.%${searchTerm}%,job_description.ilike.%${searchTerm}%,required_skills.cs.{${searchTerm}}`)
      .eq('job_status', 'posted')
      .order('posted_date', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return data || [];
  }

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
    return data || [];
  }
}