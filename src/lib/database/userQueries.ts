import { supabase } from "@/integrations/supabase/client";
import { getCurrentUserIdentity, validateAuthUserId } from "@/utils/idHelpers";

export interface CreateNotificationData {
  title: string;
  content: string;
  type: string;
  related_id?: string;
}

/**
 * Centralized user-related database operations using consistent auth user IDs
 */
export class UserQueries {
  /**
   * Get notifications for the current authenticated user
   */
  static async getNotificationsForCurrentUser() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');
    
    return supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
  }

  /**
   * Get notifications for a specific auth user ID
   */
  static async getNotificationsForUser(authUserId: string) {
    validateAuthUserId(authUserId);
    
    return supabase
      .from('notifications')
      .select('*')
      .eq('user_id', authUserId)
      .order('created_at', { ascending: false });
  }

  /**
   * Create a notification for a specific auth user ID
   */
  static async createNotification(authUserId: string, notification: CreateNotificationData) {
    validateAuthUserId(authUserId);
    
    return supabase
      .from('notifications')
      .insert({
        ...notification,
        user_id: authUserId
      });
  }

  /**
   * Create a notification for a profile ID (converts to auth ID first)
   */
  static async createNotificationForProfile(profileId: string, notification: CreateNotificationData) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('user_id')
      .eq('id', profileId)
      .single();
      
    if (!profile?.user_id) {
      throw new Error(`Profile not found: ${profileId}`);
    }
    
    return this.createNotification(profile.user_id, notification);
  }

  /**
   * Mark notification as read
   */
  static async markNotificationAsRead(notificationId: string) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');
    
    return supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', notificationId)
      .eq('user_id', user.id);
  }

  /**
   * Get user profile by auth user ID
   */
  static async getUserProfileByAuthId(authUserId: string) {
    validateAuthUserId(authUserId);
    
    return supabase
      .from('profiles')
      .select('*')
      .eq('user_id', authUserId)
      .maybeSingle();
  }

  /**
   * Get current user's profile
   */
  static async getCurrentUserProfile() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');
    
    return this.getUserProfileByAuthId(user.id);
  }

  /**
   * Get multiple user profiles by auth user IDs (for batch operations)
   */
  static async getUserProfilesByAuthIds(authUserIds: string[]) {
    authUserIds.forEach(validateAuthUserId);
    
    return supabase
      .from('profiles')
      .select('*')
      .in('user_id', authUserIds);
  }

  /**
   * Check if current user has a specific role
   */
  static async currentUserHasRole(role: 'admin' | 'moderator' | 'user') {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;
    
    const { data } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', role)
      .maybeSingle();
      
    return !!data;
  }
}