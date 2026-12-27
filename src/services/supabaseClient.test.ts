import { describe, expect, it } from 'vitest'
import { getSupabaseAuthOptions, readSupabaseConfiguration } from './supabaseClient'

describe('Supabase configuration', () => {
  it('returns null if required variables are missing', () => {
    expect(readSupabaseConfiguration({})).toBeNull()
    expect(readSupabaseConfiguration({ VITE_SUPABASE_URL: 'https://project.supabase.co' })).toBeNull()
  })
  it('accepts a URL and public client key without making a network call', () => {
    expect(readSupabaseConfiguration({ VITE_SUPABASE_URL: 'https://project.supabase.co', VITE_SUPABASE_ANON_KEY: 'public-test-key' })).toEqual({ url: 'https://project.supabase.co', anonKey: 'public-test-key' })
  })
  it('rejects malformed URLs', () => {
    expect(readSupabaseConfiguration({ VITE_SUPABASE_URL: 'not-a-url', VITE_SUPABASE_ANON_KEY: 'key' })).toBeNull()
  })
  it('configures persistent browser sessions and token refresh', () => {
    expect(getSupabaseAuthOptions()).toEqual({ persistSession: true, autoRefreshToken: true, detectSessionInUrl: true })
  })
})
