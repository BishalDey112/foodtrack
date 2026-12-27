import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabaseClient, supabaseSetupMessage } from '../services/supabaseClient'
import { signIn, signOut, signUp } from '../services/authService'
import { setActiveStorageUser } from '../services/sync/storageScope'
import PwaActions from './PwaActions'

type AuthState = { status: 'checking' | 'signed-out' | 'signed-in' | 'not-configured'; user: User | null }
interface AuthContextValue extends AuthState { logout: () => Promise<void> }
const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthGate.')
  return context
}

function stateFromSession(session: Session | null): AuthState {
  return { status: session ? 'signed-in' : 'signed-out', user: session?.user ?? null }
}

export function initialAuthState(configured: boolean): AuthState {
  return configured ? { status: 'checking', user: null } : { status: 'not-configured', user: null }
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>(() => initialAuthState(Boolean(supabaseClient)))
  useEffect(() => {
    if (!supabaseClient) return
    let active = true
    const { data: { subscription } } = supabaseClient.auth.onAuthStateChange((_event, session) => {
      if (active) {
        if (!session) setActiveStorageUser(null)
        setAuth(stateFromSession(session))
      }
    })
    void supabaseClient.auth.getSession().then(({ data, error }) => {
      if (active) setAuth(error ? { status: 'signed-out', user: null } : stateFromSession(data.session))
    })
    return () => { active = false; subscription.unsubscribe() }
  }, [])

  const value = useMemo<AuthContextValue>(() => ({ ...auth, logout: signOut }), [auth])
  if (auth.status === 'checking') return <main className="auth-shell"><section className="auth-card" aria-live="polite"><div className="auth-mark">f.</div><h1>Opening your FoodTrack space</h1><p>Checking your saved sign-in…</p><div className="auth-loading" /></section></main>
  if (auth.status === 'not-configured') return <main className="auth-shell"><section className="auth-card"><div className="auth-mark">f.</div><p className="auth-eyebrow">FOODTRACK SETUP</p><h1>Connect your Supabase project</h1><p>Authentication is ready to configure. Add your project URL and public client key to <code>.env.local</code>, then restart FoodTrack.</p><pre className="auth-env">VITE_SUPABASE_URL=https://your-project.supabase.co<br />VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key</pre><p className="auth-small">{supabaseSetupMessage} Never use a service-role key here.</p></section></main>
  if (auth.status === 'signed-out') return <AuthContext.Provider value={value}><AuthScreen /></AuthContext.Provider>
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(''); setError('')
    try {
      if (mode === 'login') { await signIn({ email, password }); setMessage('Signed in successfully.') }
      else {
        const result = await signUp({ email, password })
        setMessage(result.confirmationRequired ? 'Account created. Check your email for a confirmation link, then sign in.' : 'Account created and signed in.')
        if (result.confirmationRequired) setMode('login')
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Authentication could not be completed. Please try again.') }
    finally { setBusy(false) }
  }
  return <main className="auth-shell"><section className="auth-card"><div className="auth-card-top"><div className="auth-mark">f.</div><PwaActions /></div><p className="auth-eyebrow">YOUR PERSONAL WELLNESS JOURNAL</p><h1>{mode === 'login' ? 'Welcome back.' : 'Create your account.'}</h1><p>Sign in to open your FoodTrack space.</p><div className="auth-tabs"><button type="button" aria-pressed={mode === 'login'} onClick={() => { setMode('login'); setError(''); setMessage('') }}>Log in</button><button type="button" aria-pressed={mode === 'signup'} onClick={() => { setMode('signup'); setError(''); setMessage('') }}>Create account</button></div><form className="auth-form" onSubmit={submit} noValidate><label>Email address<input autoComplete="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label><label>Password<input autoComplete={mode === 'login' ? 'current-password' : 'new-password'} type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} /><small>At least 8 characters.</small></label><button type="submit" className="auth-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}</button></form>{error && <p role="alert" className="auth-error">{error}</p>}{message && <p role="status" className="auth-message">{message}</p>}<p className="auth-small">FoodTrack keeps a local browser cache and synchronizes records to your account when internet access is available.</p><a className="auth-community-link" href="/community">Explore public community posts</a></section></main>
}
