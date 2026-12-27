import { describe, expect, it } from 'vitest'
import { applyTheme, loadTheme, saveTheme, themeStorageKey, type ThemeStorage } from './themeService'

function memoryStorage(): ThemeStorage {
  const values = new Map<string, string>()
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value) } }
}

describe('theme preference', () => {
  it('defaults to the existing light theme', () => {
    expect(loadTheme(memoryStorage())).toBe('light')
  })

  it('persists the selected theme so a later app load restores it', () => {
    const storage = memoryStorage()
    expect(saveTheme('dark', storage)).toBe('dark')
    expect(storage.getItem(themeStorageKey)).toBe('dark')
    expect(loadTheme(storage)).toBe('dark')
  })

  it('applies the theme to the document root immediately', () => {
    const root = { dataset: {} } as Pick<HTMLElement, 'dataset'>
    applyTheme('dark', root)
    expect(root.dataset.theme).toBe('dark')
  })

  it('falls back to light for an unknown stored value', () => {
    const storage: ThemeStorage = { getItem: () => 'purple', setItem: () => {} }
    expect(loadTheme(storage)).toBe('light')
  })
})
