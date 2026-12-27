import { requireSupabaseClient } from '../supabaseClient'
import { currentUserId, type DatabaseRecord } from '../database/shared'

export type SyncTable = 'custom_foods' | 'recipes' | 'diary_entries' | 'workouts'
export type CloudSyncRow = DatabaseRecord & { id: string; user_id: string; client_id: string; created_at: string; updated_at: string; deleted_at: string | null }

const PAGE_SIZE = 500

export async function listCloudRows<T extends CloudSyncRow>(table: SyncTable): Promise<T[]> {
  const userId = await currentUserId()
  const rows: T[] = []
  for (let start = 0; ; start += PAGE_SIZE) {
    const { data, error } = await requireSupabaseClient().from(table).select('*').eq('user_id', userId).range(start, start + PAGE_SIZE - 1)
    if (error) throw new Error(error.message)
    const page = (data ?? []) as T[]
    rows.push(...page)
    if (page.length < PAGE_SIZE) return rows
  }
}

export async function upsertCloudRow<T extends DatabaseRecord>(table: SyncTable, clientId: string, values: T): Promise<void> {
  if (!clientId.trim()) throw new Error('A stable local record ID is required for synchronization.')
  const userId = await currentUserId()
  const client = requireSupabaseClient()
  const updatedAt = typeof values.updated_at === 'string' ? values.updated_at : new Date().toISOString()
  const { data: existing, error: readError } = await client.from(table).select('updated_at,deleted_at').eq('user_id', userId).eq('client_id', clientId).maybeSingle()
  if (readError) throw new Error(readError.message)
  if (existing) {
    const newestRemoteAt = Math.max(Date.parse(existing.updated_at), existing.deleted_at ? Date.parse(existing.deleted_at) : Number.NEGATIVE_INFINITY)
    // A delayed offline edit must not overwrite a newer cloud edit or revive
    // a record deleted on another device. A later intentional edit may restore it.
    if (Number.isFinite(newestRemoteAt) && newestRemoteAt >= Date.parse(updatedAt)) return
  }
  const { error } = await client.from(table).upsert({
    ...values,
    user_id: userId,
    client_id: clientId,
    deleted_at: null,
    updated_at: updatedAt,
  }, { onConflict: 'user_id,client_id' })
  if (error) throw new Error(error.message)
}

export async function tombstoneCloudRow(table: SyncTable, clientId: string): Promise<void> {
  if (!clientId.trim()) throw new Error('A stable local record ID is required for synchronization.')
  const userId = await currentUserId()
  const now = new Date().toISOString()
  const { error } = await requireSupabaseClient().from(table).update({ deleted_at: now, updated_at: now }).eq('user_id', userId).eq('client_id', clientId)
  if (error) throw new Error(error.message)
}
