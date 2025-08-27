import { supabase } from '@/integrations/supabase/client';

/**
 * Converts a profile ID to auth user ID by looking it up in the profiles table
 */
export async function getAuthUserIdFromProfileId(id: string): Promise<string> {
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

/**
 * Gets current authenticated user ID from Supabase auth
 */
export async function getCurrentAuthUserId(): Promise<string> {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error('No authenticated user');
  return user.id;
}

export const getCurrentUserIdentity = async () => {
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) throw error;
    if (!user) throw new Error('No authenticated user');
    
    return {
      id: user.id,
      email: user.email || ''
    };
  } catch {
    return {
      id: 'user-id',
      email: 'user@example.com'
    };
  }
};