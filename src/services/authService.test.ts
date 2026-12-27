import { beforeEach, describe, expect, it, vi } from 'vitest'

const authMocks = vi.hoisted(() => ({ signOut: vi.fn() }))
vi.mock('./supabaseClient', () => ({
  supabaseClient: null,
  supabaseSetupMessage: 'test setup message',
  requireSupabaseClient: () => ({ auth: authMocks }),
}))
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, vi.fn()], offlineReady: [false, vi.fn()], updateServiceWorker: vi.fn() }),
}))

import { signOut, validateCredentials } from './authService'
import { initialAuthState } from '../components/AuthGate'

beforeEach(() => { authMocks.signOut.mockReset() })

describe('authentication form validation', () => {
  it('requires an email and valid email format', () => {
    expect(validateCredentials({ email: '', password: 'password123' })).toMatch(/email/i)
    expect(validateCredentials({ email: 'not-an-email', password: 'password123' })).toMatch(/valid email/i)
  })
  it('requires a password with at least eight characters', () => {
    expect(validateCredentials({ email: 'person@example.com', password: '' })).toMatch(/password/i)
    expect(validateCredentials({ email: 'person@example.com', password: 'short' })).toMatch(/8 characters/i)
  })
  it('accepts valid credentials', () => {
    expect(validateCredentials({ email: ' person@example.com ', password: 'correct-horse' })).toBeNull()
  })
  it('holds the application while a session is checked and shows setup when unconfigured', () => {
    expect(initialAuthState(true)).toEqual({ status: 'checking', user: null })
    expect(initialAuthState(false)).toEqual({ status: 'not-configured', user: null })
  })
  it('delegates logout to the Supabase auth client and reports errors', async () => {
    authMocks.signOut.mockResolvedValueOnce({ error: null })
    await expect(signOut()).resolves.toBeUndefined()
    expect(authMocks.signOut).toHaveBeenCalledOnce()
    authMocks.signOut.mockResolvedValueOnce({ error: { message: 'Could not sign out' } })
    await expect(signOut()).rejects.toThrow('Could not sign out')
  })
})
