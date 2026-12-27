import { scopedStorage } from './sync/storageScope'
export type DateFormat = 'DD MMM YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD'
export interface AppPreferences { dateFormat: DateFormat }
export interface PreferencesStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }
const preferencesKey = 'foodtrack.preferences.v1'
const defaults: AppPreferences = { dateFormat: 'DD MMM YYYY' }
const formats = new Set<DateFormat>(['DD MMM YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'])

function browserStorage(): PreferencesStorage | null {
  try { return scopedStorage(window.localStorage) } catch { return null }
}

export function loadPreferences(storage: PreferencesStorage | null = browserStorage()): AppPreferences {
  if (!storage) return { ...defaults }
  try {
    const parsed: unknown = JSON.parse(storage.getItem(preferencesKey) ?? 'null')
    if (!parsed || typeof parsed !== 'object') return { ...defaults }
    const value = (parsed as Partial<AppPreferences>).dateFormat
    return formats.has(value as DateFormat) ? { dateFormat: value as DateFormat } : { ...defaults }
  } catch { return { ...defaults } }
}

export function savePreferences(preferences: AppPreferences, storage: PreferencesStorage | null = browserStorage()): AppPreferences {
  if (!formats.has(preferences.dateFormat)) throw new Error('Choose one of the available date formats.')
  if (!storage) throw new Error('Settings could not be saved because browser storage is unavailable.')
  try { storage.setItem(preferencesKey, JSON.stringify(preferences)) } catch {
    throw new Error('Settings could not be saved in this browser. Check available storage and try again.')
  }
  return { ...preferences }
}

export function formatDisplayDate(dateKey: string, format: DateFormat = loadPreferences().dateFormat): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) throw new Error('Choose a valid date.')
  const [year, month, day] = dateKey.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) throw new Error('Choose a valid date.')
  if (format === 'YYYY-MM-DD') return dateKey
  if (format === 'MM/DD/YYYY') return `${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}/${year}`
  const parts = new Intl.DateTimeFormat('en', { day: '2-digit', month: 'short', year: 'numeric' }).formatToParts(date)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? ''
  return `${part('day')} ${part('month')} ${part('year')}`
}
