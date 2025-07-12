import { supabase } from "@/integrations/supabase/client";
import { Job, JobWithPoster } from "@/types/domains";

/**
 * Basic job query operations
 */
export class BaseJobQueries {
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
}