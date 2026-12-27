import { useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { formatDisplayDate, loadPreferences, savePreferences, type AppPreferences, type DateFormat } from '../services/preferencesService'
import type { Theme } from '../services/themeService'

export default function Settings({ user, onLogout, onPreferencesChange, theme, onThemeChange }: { user: User; onLogout: () => Promise<void>; onPreferencesChange: (preferences: AppPreferences) => void; theme: Theme; onThemeChange: (theme: Theme) => void }) {
  const [preferences, setPreferences] = useState(loadPreferences)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  const createdDate = user.created_at ? user.created_at.slice(0, 10) : ''

  function updateDateFormat(dateFormat: DateFormat) {
    setError(''); setNotice('')
    try {
      const next = savePreferences({ ...preferences, dateFormat })
      setPreferences(next); onPreferencesChange(next); setNotice('Date format saved in this browser.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The preference could not be saved.') }
  }

  function updateTheme(next: Theme) {
    setError(''); setNotice('')
    try { onThemeChange(next); setNotice(`${next === 'dark' ? 'Dark' : 'Light'} mode selected and saved in this browser.`) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'The theme could not be saved.') }
  }

  async function logout() {
    setLoggingOut(true); setError('')
    try { await onLogout() } catch (cause) { setError(cause instanceof Error ? cause.message : 'Logout could not be completed.') }
    finally { setLoggingOut(false) }
  }

  return <>
    <section className="page-heading settings-page-heading"><div><p className="eyebrow">YOUR PREFERENCES</p><h1 className="mt-2 text-[32px] font-semibold leading-tight tracking-[-0.055em] text-ink sm:text-[38px]">Settings</h1><p className="mt-2 text-sm leading-6 text-muted">Manage your account and how FoodTrack is displayed.</p></div></section>
    {notice && <p className="settings-notice" role="status">{notice}</p>}{error && <p className="diary-action-error" role="alert">{error}</p>}
    <section className="settings-card panel" aria-labelledby="account-settings-title"><div className="settings-card-heading"><span className="settings-card-icon">@</span><div><h2 id="account-settings-title">Account</h2><p>Your signed-in Supabase account</p></div></div><dl className="settings-account-details"><div><dt>Email</dt><dd>{user.email || 'No email is available for this account.'}</dd></div><div><dt>Account created</dt><dd>{createdDate ? formatDisplayDate(createdDate, preferences.dateFormat) : 'Not available'}</dd></div></dl><button type="button" className="button-secondary settings-logout" disabled={loggingOut} onClick={() => void logout()}>{loggingOut ? 'Logging out…' : 'Log out'}</button></section>
    <section className="settings-card panel" aria-labelledby="preferences-title"><div className="settings-card-heading"><span className="settings-card-icon">Aa</span><div><h2 id="preferences-title">Application preferences</h2><p>These choices are saved in this browser.</p></div></div><label className="settings-field">Preferred date format<select value={preferences.dateFormat} onChange={(event) => updateDateFormat(event.currentTarget.value as DateFormat)}><option>DD MMM YYYY</option><option>MM/DD/YYYY</option><option>YYYY-MM-DD</option></select><small>Example: {formatDisplayDate('2026-12-23', preferences.dateFormat)}</small></label><div className="settings-unavailable"><strong>Weight unit</strong><p>FoodTrack does not currently track body weight, so there is no unit preference to set.</p></div></section>
    <section className="settings-card panel" aria-labelledby="appearance-title"><div className="settings-card-heading"><span className="settings-card-icon" aria-hidden="true">{theme === 'dark' ? '☾' : '☼'}</span><div><h2 id="appearance-title">Appearance</h2><p>Choose how FoodTrack looks on this browser.</p></div></div><div className="theme-options" role="group" aria-label="Theme selection"><button type="button" className={`theme-option ${theme === 'light' ? 'theme-option-active' : ''}`} aria-pressed={theme === 'light'} onClick={() => updateTheme('light')}><span className="theme-symbol" aria-hidden="true">☼</span><span><strong>Light Mode</strong><small>{theme === 'light' ? 'Current theme' : 'Soft neutral background'}</small></span></button><button type="button" className={`theme-option ${theme === 'dark' ? 'theme-option-active' : ''}`} aria-pressed={theme === 'dark'} onClick={() => updateTheme('dark')}><span className="theme-symbol" aria-hidden="true">☾</span><span><strong>Dark Mode</strong><small>{theme === 'dark' ? 'Current theme' : 'Dim background and light text'}</small></span></button></div><p className="appearance-current" role="status">Current theme: <strong>{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</strong></p></section>
    <section className="settings-card panel" aria-labelledby="privacy-title"><div className="settings-card-heading"><span className="settings-card-icon">✓</span><div><h2 id="privacy-title">Data and privacy</h2><p>Where your FoodTrack information is stored</p></div></div><ul className="settings-privacy-list"><li>Per-account browser cache: <code>foodtrack.user.&lt;account-id&gt;.*</code></li><li>Pending cloud changes: <code>foodtrack.syncOutbox.v1.&lt;account-id&gt;</code></li><li>Unscoped pre-sync records: <code>foodtrack.diary.v1</code>, <code>foodtrack.customFoods.v1</code>, <code>foodtrack.recipes.v1</code>, and <code>foodtrack.workouts.v1</code></li><li>Date preferences: <code>foodtrack.preferences.v1</code></li><li>Theme preference: <code>foodtrack.theme.v1</code></li><li>Cloud-only choice backup: <code>foodtrack.preSyncBackup.v1.&lt;account-id&gt;</code></li></ul><p className="settings-privacy-note">Food, recipe, diary, and workout records are cached in this browser and synchronized to the signed-in Supabase account. Preferences remain local. If a cloud request fails, the app keeps the local record and queues the change for retry. Records are separated by account on this device; do not clear browser storage while a sync is pending.</p><p className="settings-privacy-note">The Project URL and public client key are kept in your local environment configuration and are not displayed here. Never use a service-role key in the browser.</p></section>
  </>
}
