import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { foodCatalog } from '../../data/foods'

const cloud = vi.hoisted(() => ({
  currentUserId: vi.fn(), listCloudRows: vi.fn(), upsertCloudRow: vi.fn(), tombstoneCloudRow: vi.fn(),
  rows: new Map<string, Record<string, unknown>>(), failClientId: '' as string,
}))
vi.mock('../database/shared', () => ({ currentUserId: cloud.currentUserId }))
vi.mock('./cloudRepository', () => ({
  listCloudRows: cloud.listCloudRows,
  upsertCloudRow: cloud.upsertCloudRow,
  tombstoneCloudRow: cloud.tombstoneCloudRow,
}))

import { addFoodToDiary } from '../diaryService'
import { createCustomFood, loadCustomFoods } from '../userFoodService'
import { customFoodToCloud } from './mappers'
import { bootstrapCloudSync, enqueueCloudUpsert, flushSyncOutbox, keepCloudDataOnThisDevice, mergeLegacyDataIntoCloud } from './syncService'
import { setActiveStorageUser, syncMarkerKey } from './storageScope'

function seedCloudMocks() {
  cloud.rows.clear(); cloud.failClientId = ''
  cloud.currentUserId.mockReset().mockResolvedValue('user-1')
  cloud.listCloudRows.mockImplementation(async (table: string) => [...cloud.rows.values()].filter((row) => row.table === table).map(({ table: _table, ...row }) => row))
  cloud.upsertCloudRow.mockImplementation(async (table: string, clientId: string, values: Record<string, unknown>) => {
    if (cloud.failClientId === clientId) { cloud.failClientId = ''; throw new Error('Temporary network failure') }
    const key = `${table}:${clientId}`
    const previous = cloud.rows.get(key)
    cloud.rows.set(key, { table, id: previous?.id ?? `cloud-${cloud.rows.size + 1}`, user_id: 'user-1', client_id: clientId, created_at: values.created_at ?? '2026-12-24T00:00:00.000Z', updated_at: values.updated_at ?? '2026-12-24T00:00:00.000Z', deleted_at: null, ...values })
  })
  cloud.tombstoneCloudRow.mockResolvedValue(undefined)
}

describe('local-to-cloud migration safety', () => {
  let storage: Map<string, string>
  beforeEach(() => {
    seedCloudMocks(); setActiveStorageUser(null); storage = new Map()
    vi.stubGlobal('window', { localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) }, dispatchEvent: vi.fn() })
  })
  afterEach(() => { setActiveStorageUser(null); vi.unstubAllGlobals() })

  it('merges local records into the signed-in account and verifies the migration marker', async () => {
    const food = createCustomFood({ name: 'Migration dal', alternativeNames: ['test lentils'], category: 'Bengali', preparationMethod: 'Boiled', nutritionPer100g: { caloriesKcal: 110, proteinG: 7, carbohydratesG: 18, fatG: 1 }, defaultServing: { label: 'Bowl', grams: 150 } })
    const entry = addFoodToDiary(foodCatalog[0], 'Dinner', 175.5, '2026-12-23')
    await mergeLegacyDataIntoCloud('user-1')
    expect(cloud.rows.has(`custom_foods:${food.id}`)).toBe(true)
    expect(cloud.rows.has(`diary_entries:${entry.id}`)).toBe(true)
    expect(storage.has(syncMarkerKey('user-1'))).toBe(true)
    expect(storage.has('foodtrack.customFoods.v1')).toBe(true)
    expect(storage.has('foodtrack.diary.v1')).toBe(true)
  })

  it('can retry a partially completed migration without duplicating uploaded records', async () => {
    const food = createCustomFood({ name: 'Retry dal', alternativeNames: [], category: 'Bengali', preparationMethod: '', nutritionPer100g: { caloriesKcal: 100, proteinG: 6, carbohydratesG: 15, fatG: 1 }, defaultServing: { label: '100 g', grams: 100 } })
    const entry = addFoodToDiary(foodCatalog[0], 'Breakfast', 100, '2026-12-23')
    cloud.failClientId = entry.id
    await expect(mergeLegacyDataIntoCloud('user-1')).rejects.toThrow('Temporary network failure')
    expect(storage.has(syncMarkerKey('user-1'))).toBe(false)
    await expect(mergeLegacyDataIntoCloud('user-1')).resolves.toBeUndefined()
    expect([...cloud.rows.keys()].sort()).toEqual([`custom_foods:${food.id}`, `diary_entries:${entry.id}`].sort())
    expect(storage.has(syncMarkerKey('user-1'))).toBe(true)
  })

  it('keeps a failed outbox request for safe retry', async () => {
    await enqueueCloudUpsert('user-1', 'workouts', 'workout-retry', { name: 'Walk', duration_minutes: 20 })
    cloud.failClientId = 'workout-retry'
    await expect(flushSyncOutbox('user-1')).rejects.toThrow('Temporary network failure')
    await expect(flushSyncOutbox('user-1')).resolves.toBe(1)
    expect([...cloud.rows.keys()]).toContain('workouts:workout-retry')
    await expect(flushSyncOutbox('user-1')).resolves.toBe(0)
  })

  it('does not overwrite a newer cloud edit during local merge', async () => {
    const local = createCustomFood({ name: 'Device version', alternativeNames: [], category: 'Bengali', preparationMethod: 'Local', nutritionPer100g: { caloriesKcal: 100, proteinG: 5, carbohydratesG: 10, fatG: 1 }, defaultServing: { label: '100 g', grams: 100 } })
    const cloudVersion = { ...local, name: 'Cloud version', preparationMethod: 'Cloud', updatedAt: '2030-01-01T00:00:00.000Z' }
    cloud.rows.set(`custom_foods:${local.id}`, { table: 'custom_foods', id: 'existing-cloud-row', user_id: 'user-1', client_id: local.id, created_at: local.createdAt, updated_at: cloudVersion.updatedAt, deleted_at: null, ...customFoodToCloud(cloudVersion) })
    await mergeLegacyDataIntoCloud('user-1')
    expect(cloud.upsertCloudRow).not.toHaveBeenCalled()
    expect(loadCustomFoods()[0]?.name).toBe('Cloud version')
  })

  it('backs up unscoped local data before selecting cloud-only records', async () => {
    storage.set('foodtrack.diary.v1', '{kept-local-data}')
    await keepCloudDataOnThisDevice('user-1')
    expect(storage.get('foodtrack.diary.v1')).toBe('{kept-local-data}')
    expect(storage.has('foodtrack.preSyncBackup.v1.user-1')).toBe(true)
    expect(storage.has(syncMarkerKey('user-1'))).toBe(true)
  })

  it('does not offer handled legacy records to a different account on this browser', async () => {
    createCustomFood({ name: 'Private legacy food', alternativeNames: [], category: 'Bengali', preparationMethod: '', nutritionPer100g: { caloriesKcal: 90, proteinG: 4, carbohydratesG: 12, fatG: 1 }, defaultServing: { label: '100 g', grams: 100 } })
    await mergeLegacyDataIntoCloud('user-1')
    cloud.currentUserId.mockResolvedValue('user-2')
    const result = await bootstrapCloudSync('user-2')
    expect(result.needsChoice).toBe(false)
    expect(result.localCounts).toEqual({ foods: 0, recipes: 0, diary: 0, workouts: 0 })
  })

  it('keeps a previously synchronized per-user cache available if cloud access is offline', async () => {
    storage.set(syncMarkerKey('user-1'), JSON.stringify({ completedAt: '2026-12-23T00:00:00.000Z', mode: 'merged' }))
    setActiveStorageUser('user-1')
    createCustomFood({ name: 'Cached food', alternativeNames: [], category: 'Bengali', preparationMethod: '', nutritionPer100g: { caloriesKcal: 90, proteinG: 4, carbohydratesG: 12, fatG: 1 }, defaultServing: { label: '100 g', grams: 100 } })
    cloud.listCloudRows.mockRejectedValue(new Error('Network unavailable'))
    const result = await bootstrapCloudSync('user-1')
    expect(result.needsChoice).toBe(false)
    expect(result.offlineReason).toMatch(/Network unavailable/)
    expect(loadCustomFoods()[0]?.name).toBe('Cached food')
  })
})
