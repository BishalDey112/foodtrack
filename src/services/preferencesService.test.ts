import { describe, expect, it } from 'vitest'
import { formatDisplayDate, loadPreferences, savePreferences, type PreferencesStorage } from './preferencesService'

function memoryStorage(initial?: string): PreferencesStorage & { value: string | null } {
  return { value: initial ?? null, getItem() { return this.value }, setItem(_key, value) { this.value = value } }
}

describe('application preferences', () => {
  it('saves a preferred date format and restores it after reloading', () => {
    const storage = memoryStorage()
    expect(savePreferences({ dateFormat: 'MM/DD/YYYY' }, storage)).toEqual({ dateFormat: 'MM/DD/YYYY' })
    expect(loadPreferences(memoryStorage(storage.value ?? undefined))).toEqual({ dateFormat: 'MM/DD/YYYY' })
    expect(formatDisplayDate('2026-12-23', loadPreferences(storage).dateFormat)).toBe('12/23/2026')
  })
  it('uses a safe default for missing, invalid, or corrupted saved preferences', () => {
    expect(loadPreferences(memoryStorage())).toEqual({ dateFormat: 'DD MMM YYYY' })
    expect(loadPreferences(memoryStorage('{broken'))).toEqual({ dateFormat: 'DD MMM YYYY' })
    expect(loadPreferences(memoryStorage('{"dateFormat":"nonsense"}'))).toEqual({ dateFormat: 'DD MMM YYYY' })
  })
  it('formats dates without changing their local calendar day', () => {
    expect(formatDisplayDate('2026-12-23', 'YYYY-MM-DD')).toBe('2026-12-23')
    expect(formatDisplayDate('2026-12-23', 'DD MMM YYYY')).toBe('23 Dec 2026')
    expect(() => formatDisplayDate('2026-02-30')).toThrow('Choose a valid date.')
  })
})
