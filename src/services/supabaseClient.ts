import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export interface SupabaseEnvironment {
  VITE_SUPABASE_URL?: string
  VITE_SUPABASE_ANON_KEY?: string
}

export interface SupabaseConfiguration {
  url: string
  anonKey: string
}

export function readSupabaseConfiguration(environment: SupabaseEnvironment): SupabaseConfiguration | null {
  const url = environment.VITE_SUPABASE_URL?.trim()
  const anonKey = environment.VITE_SUPABASE_ANON_KEY?.trim()
  if (!url || !anonKey) return null
  try {
    const parsed = new URL(url)
    if (!['http:', 'https:'].includes(parsed.protocol)) return null
  } catch {
    return null
  }
  return { url, anonKey }
}

export function getSupabaseAuthOptions() {
  return { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } as const
}

export const supabaseConfiguration = readSupabaseConfiguration(import.meta.env)
export const supabaseClient: SupabaseClient | null = supabaseConfiguration
  ? createClient(supabaseConfiguration.url, supabaseConfiguration.anonKey, {
      auth: getSupabaseAuthOptions(),
    })
  : null

export const supabaseSetupMessage = 'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local, then restart the development server.'

export function requireSupabaseClient(): SupabaseClient {
  if (!supabaseClient) throw new Error(supabaseSetupMessage)
  return supabaseClient
}
