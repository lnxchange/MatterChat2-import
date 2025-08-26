import { supabase } from "@/integrations/supabase/client";

export interface UserIdentity {
  authUserId: string;
  profileId?: string;
}

/**
 * Gets the current user's identity with both auth and profile IDs
 */
export async function getCurrentUserIdentity(): Promise<UserIdentity> {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    throw new Error('No authenticated user');
  }
  
  const { data: profile } = await supabase
    .from('profiles')
    .select('id')
    .eq('user_id', user.id)
    .maybeSingle();
  
  return {
    authUserId: user.id,
    profileId: profile?.id
  };
}

/**
 * Converts any user ID (auth or profile) to auth user ID
 */
export async function ensureAuthUserId(id: string): Promise<string> {
  // First check if it's already an auth ID
  const { data: authUser } = await supabase.auth.admin.getUserById(id);
  if (authUser.user) {
    return id;
  }
  
  // If not, look it up in profiles
  const { data: profile } = await supabase
    .from('profiles')
    .select('user_id')
    .eq('id', id)
    .maybeSingle();
    
  if (profile?.user_id) {
    return profile.user_id;
  }
  
  throw new Error(`Cannot resolve user ID: ${id}`);
}

/**
 * Validates that an ID is a valid auth user ID format
 */
export function isValidAuthUserId(id: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id);
}

/**
 * Validates auth user ID and throws if invalid
 */
export function validateAuthUserId(id: string): string {
  if (!isValidAuthUserId(id)) {
    throw new Error(`Invalid auth user ID format: ${id}`);
  }
  return id;
}

/**
 * Gets profile ID from auth user ID
 */
export async function getProfileIdFromAuthId(authUserId: string): Promise<string | null> {
  const { data: profile } = await supabase
    .from('profiles')
    .select('id')
    .eq('user_id', authUserId)
    .maybeSingle();
    
  return profile?.id || null;
}

/**
 * Type guard to check if ID might be a profile ID vs auth ID
 * This is heuristic-based since both are UUIDs
 */
export async function detectIdType(id: string): Promise<'auth' | 'profile' | 'unknown'> {
  // Check if it exists in auth.users (would need admin access)
  // For now, we'll use the profiles table as a reference
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, user_id')
    .or(`id.eq.${id},user_id.eq.${id}`)
    .maybeSingle();
    
  if (!profile) return 'unknown';
  
  if (profile.user_id === id) return 'auth';
  if (profile.id === id) return 'profile';
  
  return 'unknown';
}