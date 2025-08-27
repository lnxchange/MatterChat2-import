import { supabase } from '@/integrations/supabase/client'

export async function getCurrentAuthUserId(): Promise<string> {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error) throw error
  if (!user) throw new Error('No authenticated user')
  return user.id
}

export async function convertProfileIdToAuthId(profileId: string): Promise<string> {
  const { data, error } = await (supabase as any).rpc('convert_profile_id_to_auth_id', { input_id: profileId })
  if (error) throw error
  return data ?? profileId
}
