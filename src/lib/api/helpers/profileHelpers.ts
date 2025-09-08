/**
 * Profile enrichment helpers
 * Provides utilities for attaching and accessing profile data
 */
import { supabase } from '@/integrations/supabase/client';
import { ProfileRow, hasProfile, WithProfile } from '@/lib/supabase/type-helpers';

/**
 * Enriches data with profile information
 * @param data Array of objects that may need profile enrichment
 * @param userIdField The field name that contains the user ID
 * @returns Data enriched with profile information
 */
export async function enrichWithProfiles<T extends Record<string, any>>(
  data: T[],
  userIdField: keyof T = 'user_id'
): Promise<(T & WithProfile<T>)[]> {
  if (!data || data.length === 0) {
    return [];
  }

  // Extract unique user IDs
  const userIds = [...new Set(data.map(item => item[userIdField]).filter(Boolean))];
  
  if (userIds.length === 0) {
    return data.map(item => ({ ...item, profiles: null }));
  }

  // Fetch profiles
  const { data: profiles } = await supabase
    .from('profiles')
    .select('*')
    .in('user_id', userIds);

  const profileMap = new Map<string, ProfileRow>();
  profiles?.forEach(profile => {
    profileMap.set(profile.user_id, profile);
  });

  // Attach profiles to data
  return data.map(item => ({
    ...item,
    profiles: profileMap.get(item[userIdField]) || null
  }));
}

/**
 * Gets display name from profile or falls back to email
 */
export function getDisplayName(profileOrUser: ProfileRow | { email?: string } | null): string {
  if (!profileOrUser) return 'Unknown User';
  
  if ('display_name' in profileOrUser && profileOrUser.display_name) {
    return profileOrUser.display_name;
  }
  
  if ('email' in profileOrUser && profileOrUser.email) {
    return profileOrUser.email.split('@')[0];
  }
  
  return 'Unknown User';
}

/**
 * Gets avatar URL from profile
 */
export function getAvatarUrl(profile: ProfileRow | null): string | null {
  return profile?.profile_picture || null;
}

/**
 * Type-safe profile accessor
 */
export function getProfile<T extends WithProfile<T>>(item: T): ProfileRow | null {
  return hasProfile(item) ? item.profiles : null;
}