import type { User } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { isAuthorizedAdmin } from './adminAuthPolicy'
export { isAuthorizedAdmin } from './adminAuthPolicy'

export const sendAdminMagicLink = async (email: string) => {
  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${window.location.origin}/input`, shouldCreateUser: false } })
  if (error) throw error
}

export const getAdminAccess = async () => {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) return { user: null, isAdmin: false }
  const { data, error: rpcError } = await supabase.rpc('is_game_admin')
  if (rpcError) return { user, isAdmin: false }
  return { user, isAdmin: isAuthorizedAdmin(user, data === true) }
}

export const subscribeToAuthChanges = (callback: (user: User | null) => void) =>
  supabase.auth.onAuthStateChange((_event, session) => {
    const user = session?.user ?? null
    // Supabase forbids awaiting auth APIs inside this callback; defer work until after it returns.
    setTimeout(() => callback(user), 0)
  }).data.subscription

export const signOutAdmin = async () => {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}