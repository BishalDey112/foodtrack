import { afterEach, describe, expect, it } from 'vitest'
import { scopedStorage, setActiveStorageUser } from './storageScope'

describe('per-user local cache scope', () => {
  afterEach(() => setActiveStorageUser(null))

  it('keeps legacy browser data separate from each authenticated user cache', () => {
    const values = new Map<string, string>()
    const store = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) } }
    const scoped = scopedStorage(store)
    scoped.setItem('foodtrack.diary.v1', 'legacy')
    setActiveStorageUser('user-a')
    scoped.setItem('foodtrack.diary.v1', 'account A')
    expect(scoped.getItem('foodtrack.diary.v1')).toBe('account A')
    setActiveStorageUser('user-b')
    expect(scoped.getItem('foodtrack.diary.v1')).toBeNull()
    scoped.setItem('foodtrack.diary.v1', 'account B')
    setActiveStorageUser(null)
    expect(scoped.getItem('foodtrack.diary.v1')).toBe('legacy')
    expect(values.get('foodtrack.user.user-a.foodtrack.diary.v1')).toBe('account A')
    expect(values.get('foodtrack.user.user-b.foodtrack.diary.v1')).toBe('account B')
  })
})
