import { supabase } from "@/integrations/supabase/client";
import { Job, JobWithPoster } from "@/types/domains";

/**
 * Basic job query operations
 */
export class BaseJobQueries {
  /**
   * Get job by ID with milestones
   */
  static async getJobById(id: string): Promise<Job | null> {
    const { data, error } = await supabase
      .from('jobs')
      .select(`
        *,
        poster:profiles!jobs_posted_by_fkey(
          id, 
          user_id, 
          first_name, 
          last_name, 
          practice_name, 
          profile_picture
        ),
        milestones(
          id,
          title,
          description,
          amount,
          due_date,
          status,
          milestone_type,
          order_index,
          percentage
        )
      `)
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null; // Not found
      throw error;
    }

    return data;
  }

  /**
   * Get job with poster information and milestones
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
        ),
        milestones(
          id,
          title,
          description,
          amount,
          due_date,
          status,
          milestone_type,
          order_index,
          percentage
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
}