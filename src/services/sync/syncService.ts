import type { CustomFood } from '../../types/food'
import type { SavedRecipe } from '../../types/recipe'
import type { FoodDiaryEntry } from '../../types/diary'
import type { WorkoutEntry } from '../../types/workout'
import { getAllDiaryEntries, replaceAllDiaryEntries, type DiaryStorage } from '../diaryService'
import { loadCustomFoods, loadRecipes, replaceCustomFoods, replaceRecipes, type UserDataStorage } from '../userFoodService'
import { loadWorkouts, replaceWorkouts, type WorkoutStorage } from '../workoutService'
import { currentUserId } from '../database/shared'
import { listCloudRows, tombstoneCloudRow, upsertCloudRow, type CloudSyncRow, type SyncTable } from './cloudRepository'
import { customFoodFromCloud, customFoodToCloud, diaryEntryFromCloud, diaryEntryToCloud, recipeFromCloud, recipeToCloud, workoutFromCloud, workoutToCloud } from './mappers'
import { setActiveStorageUser, syncBackupKey, syncMarkerKey } from './storageScope'

const localKeys = ['foodtrack.customFoods.v1', 'foodtrack.recipes.v1', 'foodtrack.diary.v1', 'foodtrack.workouts.v1', 'foodtrack.preferences.v1'] as const
const legacyDispositionKey = 'foodtrack.syncLegacyDisposition.v1'
const emptySnapshot = (): LocalSnapshot => ({ customFoods: [], recipes: [], diaryEntries: [], workouts: [] })
type LocalSnapshot = { customFoods: CustomFood[]; recipes: SavedRecipe[]; diaryEntries: FoodDiaryEntry[]; workouts: WorkoutEntry[] }
type OutboxOperation = { id: string; table: SyncTable; clientId: string; action: 'upsert' | 'delete'; values?: Record<string, unknown> }
const outboxKey = (userId: string) => `foodtrack.syncOutbox.v1.${encodeURIComponent(userId)}`
const tableRows: Record<SyncTable, () => Promise<CloudSyncRow[]>> = {
  custom_foods: () => listCloudRows('custom_foods'),
  recipes: () => listCloudRows('recipes'),
  diary_entries: () => listCloudRows('diary_entries'),
  workouts: () => listCloudRows('workouts'),
}

function rawStorage(): Storage {
  try { return window.localStorage } catch { throw new Error('Browser storage is unavailable. Cloud sync cannot safely inspect this device.') }
}

function legacySnapshot(storage: Storage): LocalSnapshot {
  return {
    customFoods: loadCustomFoods(storage as UserDataStorage),
    recipes: loadRecipes(storage as UserDataStorage),
    diaryEntries: getAllDiaryEntries(storage as DiaryStorage),
    workouts: loadWorkouts(storage as WorkoutStorage),
  }
}

function currentScopedSnapshot(): LocalSnapshot {
  return {
    customFoods: loadCustomFoods(),
    recipes: loadRecipes(),
    diaryEntries: getAllDiaryEntries(),
    workouts: loadWorkouts(),
  }
}

export function countLocalRecords(snapshot: LocalSnapshot): number {
  return snapshot.customFoods.length + snapshot.recipes.length + snapshot.diaryEntries.length + snapshot.workouts.length
}

function migrationMarkerExists(storage: Storage, userId: string): boolean {
  return storage.getItem(syncMarkerKey(userId)) !== null
}

function activateUserScope(storage: Storage, userId: string): void {
  const scopedPreferencesKey = `foodtrack.user.${encodeURIComponent(userId)}.foodtrack.preferences.v1`
  if (storage.getItem(scopedPreferencesKey) === null) {
    const previousPreferences = storage.getItem('foodtrack.preferences.v1')
    if (previousPreferences !== null) storage.setItem(scopedPreferencesKey, previousPreferences)
  }
  setActiveStorageUser(userId)
}

function saveMigrationMarker(storage: Storage, userId: string, mode: 'merged' | 'cloud-only'): void {
  storage.setItem(syncMarkerKey(userId), JSON.stringify({ completedAt: new Date().toISOString(), mode }))
}

function validateOutbox(value: unknown): value is OutboxOperation[] {
  return Array.isArray(value) && value.every((item) => !!item && typeof item === 'object'
    && typeof (item as OutboxOperation).id === 'string'
    && ['custom_foods', 'recipes', 'diary_entries', 'workouts'].includes((item as OutboxOperation).table)
    && typeof (item as OutboxOperation).clientId === 'string'
    && ['upsert', 'delete'].includes((item as OutboxOperation).action)
    && ((item as OutboxOperation).action === 'delete' || (!!(item as OutboxOperation).values && typeof (item as OutboxOperation).values === 'object' && !Array.isArray((item as OutboxOperation).values))))
}

function readOutbox(storage: Storage, userId: string): OutboxOperation[] {
  const raw = storage.getItem(outboxKey(userId))
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!validateOutbox(parsed)) throw new Error('The pending sync queue is invalid. Your local records are still available; do not clear browser storage.')
    return parsed
  } catch (cause) {
    if (cause instanceof Error && cause.message.includes('pending sync queue')) throw cause
    throw new Error('The pending sync queue could not be read. Your local records are still available; do not clear browser storage.')
  }
}

function writeOutbox(storage: Storage, userId: string, queue: OutboxOperation[]): void {
  try { storage.setItem(outboxKey(userId), JSON.stringify(queue)) } catch {
    throw new Error('A sync request could not be saved. Your local data remains available, but this change is not queued yet.')
  }
}

function rowsFromSnapshot(snapshot: LocalSnapshot): { table: SyncTable; clientId: string; values: Record<string, unknown>; updatedAt: string }[] {
  return [
    ...snapshot.customFoods.map((item) => ({ table: 'custom_foods' as const, clientId: item.id, values: customFoodToCloud(item), updatedAt: item.updatedAt })),
    ...snapshot.recipes.map((item) => ({ table: 'recipes' as const, clientId: item.id, values: recipeToCloud(item), updatedAt: item.updatedAt })),
    ...snapshot.diaryEntries.map((item) => ({ table: 'diary_entries' as const, clientId: item.id, values: diaryEntryToCloud(item), updatedAt: item.updatedAt ?? item.createdAt })),
    ...snapshot.workouts.map((item) => ({ table: 'workouts' as const, clientId: item.id, values: workoutToCloud(item), updatedAt: item.updatedAt })),
  ]
}

async function reconcileNewerLocalRows(local: LocalSnapshot, rows: Record<SyncTable, CloudSyncRow[]>): Promise<void> {
  const existing = new Map<string, CloudSyncRow>()
  for (const table of Object.keys(rows) as SyncTable[]) for (const row of rows[table]) existing.set(`${table}:${row.client_id}`, row)
  for (const record of rowsFromSnapshot(local)) {
    const cloud = existing.get(`${record.table}:${record.clientId}`)
    const localTime = Date.parse(record.updatedAt)
    const cloudTime = cloud ? Date.parse(cloud.updated_at) : Number.NEGATIVE_INFINITY
    const deletedTime = cloud?.deleted_at ? Date.parse(cloud.deleted_at) : Number.NEGATIVE_INFINITY
    if (!cloud || localTime > Math.max(cloudTime, deletedTime)) await upsertCloudRow(record.table, record.clientId, record.values)
  }
}

async function allCloudRows(): Promise<Record<SyncTable, CloudSyncRow[]>> {
  const [customFoods, recipes, diaryEntries, workouts] = await Promise.all([
    tableRows.custom_foods(), tableRows.recipes(), tableRows.diary_entries(), tableRows.workouts(),
  ])
  return { custom_foods: customFoods, recipes, diary_entries: diaryEntries, workouts }
}

function applyCloudSnapshot(rows: Record<SyncTable, CloudSyncRow[]>): void {
  replaceCustomFoods(rows.custom_foods.filter((row) => row.deleted_at === null).map(customFoodFromCloud))
  replaceRecipes(rows.recipes.filter((row) => row.deleted_at === null).map(recipeFromCloud))
  replaceAllDiaryEntries(rows.diary_entries.filter((row) => row.deleted_at === null).map(diaryEntryFromCloud))
  replaceWorkouts(rows.workouts.filter((row) => row.deleted_at === null).map(workoutFromCloud))
}

function snapshotFromRows(rows: Record<SyncTable, CloudSyncRow[]>): LocalSnapshot {
  return {
    customFoods: rows.custom_foods.filter((row) => row.deleted_at === null).map(customFoodFromCloud),
    recipes: rows.recipes.filter((row) => row.deleted_at === null).map(recipeFromCloud),
    diaryEntries: rows.diary_entries.filter((row) => row.deleted_at === null).map(diaryEntryFromCloud),
    workouts: rows.workouts.filter((row) => row.deleted_at === null).map(workoutFromCloud),
  }
}

export interface BootstrapResult { needsChoice: boolean; localCounts: { foods: number; recipes: number; diary: number; workouts: number }; offlineReason?: string }

export async function bootstrapCloudSync(userId: string): Promise<BootstrapResult> {
  if (await currentUserId() !== userId) throw new Error('The signed-in account changed. Refresh and try again.')
  const storage = rawStorage()
  // Unscoped records belong to the first account that completes setup. Keep
  // them on disk as a backup, but never offer them to a later account.
  const local = storage.getItem(legacyDispositionKey) === null ? legacySnapshot(storage) : emptySnapshot()
  const alreadyBootstrapped = migrationMarkerExists(storage, userId)
  if (!alreadyBootstrapped && countLocalRecords(local) > 0) {
    return { needsChoice: true, localCounts: { foods: local.customFoods.length, recipes: local.recipes.length, diary: local.diaryEntries.length, workouts: local.workouts.length } }
  }

  activateUserScope(storage, userId)
  try {
    await flushSyncOutbox(userId)
    const rows = await allCloudRows()
    applyCloudSnapshot(rows)
    if (!migrationMarkerExists(storage, userId)) saveMigrationMarker(storage, userId, 'cloud-only')
    window.dispatchEvent(new CustomEvent('foodtrack:cloud-refresh'))
    return { needsChoice: false, localCounts: { foods: 0, recipes: 0, diary: 0, workouts: 0 } }
  } catch (cause) {
    if (alreadyBootstrapped) return {
      needsChoice: false,
      localCounts: { foods: 0, recipes: 0, diary: 0, workouts: 0 },
      offlineReason: cause instanceof Error ? cause.message : 'Cloud access is unavailable; this browser cache remains available.',
    }
    setActiveStorageUser(null)
    throw cause
  }
}

export async function mergeLegacyDataIntoCloud(userId: string): Promise<void> {
  if (await currentUserId() !== userId) throw new Error('The signed-in account changed. Refresh and try again.')
  const storage = rawStorage()
  const local = legacySnapshot(storage)
  const existingRows = await allCloudRows()
  const existingByKey = new Map<string, CloudSyncRow>()
  for (const table of Object.keys(existingRows) as SyncTable[]) for (const row of existingRows[table]) existingByKey.set(`${table}:${row.client_id}`, row)
  const records = rowsFromSnapshot(local)
  for (const record of records) {
    const existing = existingByKey.get(`${record.table}:${record.clientId}`)
    const localTime = Date.parse(record.updatedAt)
    const cloudTime = existing ? Date.parse(existing.updated_at) : Number.NEGATIVE_INFINITY
    const cloudDeleteTime = existing?.deleted_at ? Date.parse(existing.deleted_at) : Number.NEGATIVE_INFINITY
    if (existing && Math.max(cloudTime, cloudDeleteTime) >= localTime) continue
    await upsertCloudRow(record.table, record.clientId, record.values)
  }

  const verified = await allCloudRows()
  const verifiedMap = new Map<string, CloudSyncRow>()
  for (const table of Object.keys(verified) as SyncTable[]) for (const row of verified[table]) verifiedMap.set(`${table}:${row.client_id}`, row)
  for (const record of records) {
    const cloud = verifiedMap.get(`${record.table}:${record.clientId}`)
    const existing = existingByKey.get(`${record.table}:${record.clientId}`)
    const localTime = Date.parse(record.updatedAt)
    const cloudWins = existing && Math.max(Date.parse(existing.updated_at), existing.deleted_at ? Date.parse(existing.deleted_at) : Number.NEGATIVE_INFINITY) >= localTime
    if (!cloud || (!cloudWins && cloud.deleted_at !== null)) throw new Error('Cloud verification did not find every migrated local record. Local data was kept; retry is safe.')
  }

  activateUserScope(storage, userId)
  applyCloudSnapshot(verified)
  saveMigrationMarker(storage, userId, 'merged')
  storage.setItem(legacyDispositionKey, userId)
  window.dispatchEvent(new CustomEvent('foodtrack:cloud-refresh'))
}

export async function keepCloudDataOnThisDevice(userId: string): Promise<void> {
  if (await currentUserId() !== userId) throw new Error('The signed-in account changed. Refresh and try again.')
  const storage = rawStorage()
  const backup: Record<string, string | null> = {}
  for (const key of localKeys) backup[key] = storage.getItem(key)
  try { storage.setItem(syncBackupKey(userId), JSON.stringify(backup)) } catch {
    throw new Error('The local backup could not be saved, so cloud data was not applied. Check browser storage and retry.')
  }
  const rows = await allCloudRows()
  activateUserScope(storage, userId)
  applyCloudSnapshot(rows)
  saveMigrationMarker(storage, userId, 'cloud-only')
  storage.setItem(legacyDispositionKey, userId)
  window.dispatchEvent(new CustomEvent('foodtrack:cloud-refresh'))
}

export async function enqueueCloudUpsert(userId: string, table: SyncTable, clientId: string, values: Record<string, unknown>): Promise<void> {
  const storage = rawStorage()
  const current = readOutbox(storage, userId).filter((item) => !(item.table === table && item.clientId === clientId))
  current.push({ id: `${table}:${clientId}`, table, clientId, action: 'upsert', values })
  writeOutbox(storage, userId, current)
}

export async function enqueueCloudDelete(userId: string, table: SyncTable, clientId: string): Promise<void> {
  const storage = rawStorage()
  const current = readOutbox(storage, userId).filter((item) => !(item.table === table && item.clientId === clientId))
  current.push({ id: `${table}:${clientId}`, table, clientId, action: 'delete' })
  writeOutbox(storage, userId, current)
}

export async function flushSyncOutbox(userId: string): Promise<number> {
  const storage = rawStorage()
  let queue = readOutbox(storage, userId)
  let completed = 0
  while (queue.length > 0) {
    const operation = queue[0]
    if (operation.action === 'delete') await tombstoneCloudRow(operation.table, operation.clientId)
    else await upsertCloudRow(operation.table, operation.clientId, operation.values ?? {})
    queue = queue.slice(1)
    writeOutbox(storage, userId, queue)
    completed += 1
  }
  return completed
}

export async function refreshCloudSnapshot(userId: string): Promise<LocalSnapshot> {
  if (await currentUserId() !== userId) throw new Error('The signed-in account changed. Refresh and try again.')
  await flushSyncOutbox(userId)
  let rows = await allCloudRows()
  await reconcileNewerLocalRows(currentScopedSnapshot(), rows)
  rows = await allCloudRows()
  if (readOutbox(rawStorage(), userId).length > 0) throw new Error('A new change was queued during refresh. It remains saved locally; retry sync to finish safely.')
  const snapshot = snapshotFromRows(rows)
  applyCloudSnapshot(rows)
  window.dispatchEvent(new CustomEvent('foodtrack:cloud-refresh'))
  return snapshot
}
