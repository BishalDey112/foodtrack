export type Theme = 'light' | 'dark'
export interface ThemeStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }
export const themeStorageKey = 'foodtrack.theme.v1'

function browserStorage(): ThemeStorage | null {
  try { return window.localStorage } catch { return null }
}

export function loadTheme(storage: ThemeStorage | null = browserStorage()): Theme {
  try { return storage?.getItem(themeStorageKey) === 'dark' ? 'dark' : 'light' } catch { return 'light' }
}

export function saveTheme(theme: Theme, storage: ThemeStorage | null = browserStorage()): Theme {
  if (theme !== 'light' && theme !== 'dark') throw new Error('Choose light mode or dark mode.')
  if (!storage) throw new Error('Theme could not be saved because browser storage is unavailable.')
  try { storage.setItem(themeStorageKey, theme) } catch {
    throw new Error('Theme could not be saved in this browser. Check available storage and try again.')
  }
  return theme
}

export function applyTheme(theme: Theme, root: Pick<HTMLElement, 'dataset'> = document.documentElement): void {
  root.dataset.theme = theme
}
