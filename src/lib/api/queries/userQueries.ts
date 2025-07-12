import { supabase } from "@/integrations/supabase/client";
import { 
  User, 
  UserSearchCriteria, 
  PublicUserProfile,
  PaginatedResponse 
} from "@/types/domains";

export class UserQueries {
  
  /**
   * Get user profile by user ID (auth user ID)
   */
  static async getUserProfile(userId: string): Promise<User | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      throw error;
    }

    return data;
  }

  /**
   * Get user profile by profile ID
   */
  static async getUserById(profileId: string): Promise<User | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', profileId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      throw error;
    }

    return data;
  }

  /**
   * Search users with filters
   */
  static async searchUsers(criteria: UserSearchCriteria): Promise<PaginatedResponse<PublicUserProfile>> {
    let query = supabase
      .from('profiles')
      .select(`
        id,
        user_id,
        first_name,
        last_name,
        practice_name,
        practice_areas,
        specialization_tags,
        about_me,
        rating_score,
        review_count,
        verification_status,
        profile_picture
      `, { count: 'exact' });

    // Apply filters
    if (criteria.practice_areas?.length) {
      query = query.overlaps('practice_areas', criteria.practice_areas);
    }

    if (criteria.specialization_tags?.length) {
      query = query.overlaps('specialization_tags', criteria.specialization_tags);
    }

    if (criteria.collaboration_interest?.length) {
      query = query.in('collaboration_interest', criteria.collaboration_interest);
    }

    if (criteria.member_status?.length) {
      query = query.in('member_status', criteria.member_status);
    }

    if (criteria.verification_status?.length) {
      query = query.in('verification_status', criteria.verification_status);
    }

    if (criteria.rating_min) {
      query = query.gte('rating_score', criteria.rating_min);
    }

    if (criteria.location) {
      query = query.ilike('address', `%${criteria.location}%`);
    }

    // Text search
    if (criteria.query) {
      query = query.or(`
        first_name.ilike.%${criteria.query}%,
        last_name.ilike.%${criteria.query}%,
        practice_name.ilike.%${criteria.query}%,
        about_me.ilike.%${criteria.query}%
      `);
    }

    // Only active members
    query = query.eq('member_status', 'active');

    // Sorting
    const sortBy = criteria.sort_by || 'rating_score';
    const sortOrder = criteria.sort_order || 'desc';
    
    if (sortBy === 'name') {
      query = query.order('first_name', { ascending: sortOrder === 'asc' });
    } else {
      query = query.order(sortBy, { ascending: sortOrder === 'asc' });
    }

    // Pagination
    const limit = criteria.limit || 20;
    const offset = criteria.offset || 0;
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
   * Get users by practice area
   */
  static async getUsersByPracticeArea(practiceArea: string, limit?: number): Promise<PublicUserProfile[]> {
    let query = supabase
      .from('profiles')
      .select(`
        id,
        user_id,
        first_name,
        last_name,
        practice_name,
        practice_areas,
        specialization_tags,
        about_me,
        rating_score,
        review_count,
        verification_status,
        profile_picture
      `)
      .contains('practice_areas', [practiceArea])
      .eq('member_status', 'active')
      .order('rating_score', { ascending: false });

    if (limit) {
      query = query.limit(limit);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data || [];
  }

  /**
   * Get top-rated users
   */
  static async getTopRatedUsers(limit: number = 10): Promise<PublicUserProfile[]> {
    const { data, error } = await supabase
      .from('profiles')
      .select(`
        id,
        user_id,
        first_name,
        last_name,
        practice_name,
        practice_areas,
        specialization_tags,
        about_me,
        rating_score,
        review_count,
        verification_status,
        profile_picture
      `)
      .eq('member_status', 'active')
      .not('rating_score', 'is', null)
      .gte('review_count', 3)
      .order('rating_score', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return data || [];
  }

  /**
   * Get recently joined users
   */
  static async getRecentUsers(days: number = 30, limit: number = 10): Promise<PublicUserProfile[]> {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

    const { data, error } = await supabase
      .from('profiles')
      .select(`
        id,
        user_id,
        first_name,
        last_name,
        practice_name,
        practice_areas,
        specialization_tags,
        about_me,
        rating_score,
        review_count,
        verification_status,
        profile_picture
      `)
      .gte('membership_since', since)
      .eq('member_status', 'active')
      .order('membership_since', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return data || [];
  }

  /**
   * Get all users for selection (minimal data)
   */
  static async getAllUsersMinimal(excludeUserId?: string): Promise<Array<{
    id: string;
    user_id: string;
    first_name: string;
    last_name: string;
    practice_name: string;
  }>> {
    let query = supabase
      .from('profiles')
      .select('id, user_id, first_name, last_name, practice_name')
      .eq('member_status', 'active');

    if (excludeUserId) {
      query = query.neq('user_id', excludeUserId);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data || [];
  }

  /**
   * Get user statistics
   */
  static async getUserStats(userId: string) {
    const [profile, jobsPosted, jobsCompleted] = await Promise.all([
      this.getUserProfile(userId),
      supabase.from('jobs').select('*', { count: 'exact', head: true }).eq('posted_by', userId),
      supabase.from('jobs').select('*', { count: 'exact', head: true })
        .eq('posted_by', userId)
        .eq('job_status', 'completed')
    ]);

    return {
      profile,
      jobs_posted: jobsPosted.count || 0,
      jobs_completed: jobsCompleted.count || 0,
      completion_rate: jobsPosted.count ? 
        Math.round(((jobsCompleted.count || 0) / jobsPosted.count) * 100) : 0
    };
  }
}