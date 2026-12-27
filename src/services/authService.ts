import type { User } from '@supabase/supabase-js'
import { requireSupabaseClient } from './supabaseClient'

export interface AuthCredentials { email: string; password: string }

export function validateCredentials(credentials: AuthCredentials): string | null {
  if (!credentials.email.trim()) return 'Enter your email address.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(credentials.email.trim())) return 'Enter a valid email address.'
  if (!credentials.password) return 'Enter your password.'
  if (credentials.password.length < 8) return 'Use a password with at least 8 characters.'
  return null
}

export async function signIn(credentials: AuthCredentials): Promise<void> {
  const validationError = validateCredentials(credentials)
  if (validationError) throw new Error(validationError)
  const { error } = await requireSupabaseClient().auth.signInWithPassword({ email: credentials.email.trim(), password: credentials.password })
  if (error) throw new Error(error.message)
}

export async function signUp(credentials: AuthCredentials): Promise<{ confirmationRequired: boolean }> {
  const validationError = validateCredentials(credentials)
  if (validationError) throw new Error(validationError)
  const { data, error } = await requireSupabaseClient().auth.signUp({ email: credentials.email.trim(), password: credentials.password })
  if (error) throw new Error(error.message)
  return { confirmationRequired: !data.session }
}

export async function signOut(): Promise<void> {
  const { error } = await requireSupabaseClient().auth.signOut()
  if (error) throw new Error(error.message)
}

export type AuthUser = User
