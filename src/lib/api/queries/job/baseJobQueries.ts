import { supabase } from "@/integrations/supabase/client";
import { Job, JobWithPoster } from "@/types/domains";
import { JobRow, ProfileRow } from "@/lib/supabase/type-helpers";

/**
 * Basic job query operations
 */
export class BaseJobQueries {
  /**
   * Get job by ID with milestones
   */
  static async getJobById(id: string): Promise<JobWithPoster | null> {
    const { data, error } = await supabase
      .from('jobs')
      .select(`
        *,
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
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    // Enrich with poster profile
    if (data.posted_by) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('user_id, first_name, last_name, practice_name, profile_picture')
        .eq('user_id', data.posted_by)
        .maybeSingle();

      return { ...data, poster: profile } as unknown as JobWithPoster;
    }

    return { ...data, poster: null } as unknown as JobWithPoster;
  }

  /**
   * Get job with poster information and milestones
   */
  static async getJobWithPoster(id: string): Promise<JobWithPoster | null> {
    const { data, error } = await supabase
      .from('jobs')
      .select(`
        *,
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
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    // Enrich with poster profile
    if (data.posted_by) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('user_id, first_name, last_name, practice_name, profile_picture')
        .eq('user_id', data.posted_by)
        .maybeSingle();

      return { ...data, poster: profile } as unknown as JobWithPoster;
    }

    return { ...data, poster: null } as unknown as JobWithPoster;
  }
}