export interface ScopedStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem?(key: string): void
}

let activeUserId: string | null = null

export function setActiveStorageUser(userId: string | null): void {
  activeUserId = userId?.trim() || null
}

export function getActiveStorageUser(): string | null { return activeUserId }

export function scopedStorage(storage: ScopedStorage): ScopedStorage {
  const keyForUser = (key: string) => activeUserId ? `foodtrack.user.${encodeURIComponent(activeUserId)}.${key}` : key
  return {
    getItem: (key) => storage.getItem(keyForUser(key)),
    setItem: (key, value) => storage.setItem(keyForUser(key), value),
    removeItem: storage.removeItem ? (key) => storage.removeItem!(keyForUser(key)) : undefined,
  }
}

export function syncMarkerKey(userId: string): string { return `foodtrack.cloudSync.v1.${encodeURIComponent(userId)}` }
export function syncBackupKey(userId: string): string { return `foodtrack.preSyncBackup.v1.${encodeURIComponent(userId)}` }
