import { supabase } from '../lib/supabaseClient'

export async function isAdminUser(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) {
    throw new Error(`Unable to verify administrator access: ${error.message}`)
  }

  return Boolean(data)
}
