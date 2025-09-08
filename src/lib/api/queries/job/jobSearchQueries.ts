
import { supabase } from "@/integrations/supabase/client";
import { Job, JobWithPoster, JobSearchCriteria, PaginatedResponse } from "@/types/domains";
import { enrichWithProfiles } from "@/lib/api/helpers/profileHelpers";

/**
 * Job search and filtering operations
 */
export class JobSearchQueries {
  /**
   * Get all jobs with optional filters
   */
  static async getJobs(criteria?: JobSearchCriteria): Promise<PaginatedResponse<JobWithPoster>> {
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

    // Budget filtering with single payment values
    if (criteria?.budget_min) {
      query = query.or(`hourly_rate.gte.${criteria.budget_min},fixed_budget.gte.${criteria.budget_min}`);
    }

    if (criteria?.budget_max) {
      query = query.or(`hourly_rate.lte.${criteria.budget_max},fixed_budget.lte.${criteria.budget_max}`);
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

    // Exclude jobs posted by specific user
    if (criteria?.exclude_posted_by) {
      query = query.neq('posted_by', criteria.exclude_posted_by);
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

    // Enrich jobs with poster profiles
    const jobs = data || [];
    if (jobs.length > 0) {
      const posterIds = [...new Set(jobs.map(job => job.posted_by).filter(Boolean))];
      
      if (posterIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, first_name, last_name, practice_name, profile_picture')
          .in('user_id', posterIds);

        // Attach poster profiles to jobs
        jobs.forEach(job => {
          (job as any).poster = profiles?.find(p => p.user_id === job.posted_by) || null;
        });
      }
    }

    return {
      data: jobs as unknown as JobWithPoster[],
      total: count || 0,
      page: Math.floor(offset / limit) + 1,
      limit,
      has_more: (count || 0) > offset + limit
    };
  }

  /**
   * Search jobs with full-text search
   */
  static async searchJobs(searchTerm: string, limit: number = 20): Promise<JobWithPoster[]> {
    const { data, error } = await supabase
      .from('jobs')
      .select('*')
      .or(`job_title.ilike.%${searchTerm}%,job_description.ilike.%${searchTerm}%,required_skills.cs.{${searchTerm}}`)
      .eq('job_status', 'posted')
      .order('posted_date', { ascending: false })
      .limit(limit);

    if (error) throw error;

    // Enrich jobs with poster profiles
    const jobs = data || [];
    if (jobs.length > 0) {
      const posterIds = [...new Set(jobs.map(job => job.posted_by).filter(Boolean))];
      
      if (posterIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, first_name, last_name, practice_name, profile_picture')
          .in('user_id', posterIds);

        // Attach poster profiles to jobs
        jobs.forEach(job => {
          (job as any).poster = profiles?.find(p => p.user_id === job.posted_by) || null;
        });
      }
    }

    return jobs as unknown as JobWithPoster[];
  }
}
