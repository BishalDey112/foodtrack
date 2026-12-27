import { requireSupabaseClient } from '../supabaseClient'

export type DatabaseRecord = Record<string, unknown>

export function requireNonEmptyName(name: unknown, field = 'Name'): asserts name is string {
  if (typeof name !== 'string' || !name.trim()) throw new Error(`${field} is required.`)
}

export function requirePositiveNumber(value: unknown, field: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) throw new Error(`${field} must be a positive number.`)
}

export function requireNonNegativeNumber(value: unknown, field: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Error(`${field} must be zero or more.`)
}

export async function currentUserId(): Promise<string> {
  const { data, error } = await requireSupabaseClient().auth.getSession()
  if (error) throw new Error(error.message)
  if (!data.session?.user) throw new Error('Sign in before using cloud database services.')
  return data.session.user.id
}

export async function listOwnedRecords<T extends DatabaseRecord>(table: string, orderColumn: string): Promise<T[]> {
  const userId = await currentUserId()
  const { data, error } = await requireSupabaseClient().from(table).select('*').eq('user_id', userId).order(orderColumn, { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as T[]
}

export async function deleteOwnedRecord(table: string, id: string): Promise<void> {
  if (!id.trim()) throw new Error('A record ID is required.')
  const userId = await currentUserId()
  const { error } = await requireSupabaseClient().from(table).delete().eq('id', id).eq('user_id', userId)
  if (error) throw new Error(error.message)
}

export async function updateOwnedRecord<T extends DatabaseRecord>(table: string, id: string, values: T): Promise<T> {
  if (!id.trim()) throw new Error('A record ID is required.')
  const userId = await currentUserId()
  const { data, error } = await requireSupabaseClient().from(table).update({ ...values, user_id: userId, updated_at: new Date().toISOString() }).eq('id', id).eq('user_id', userId).select().single()
  if (error) throw new Error(error.message)
  return data as T
}

export async function insertOwnedRecord<T extends DatabaseRecord>(table: string, values: T): Promise<T> {
  const userId = await currentUserId()
  const { data, error } = await requireSupabaseClient().from(table).insert({ ...values, user_id: userId }).select().single()
  if (error) throw new Error(error.message)
  return data as T
}
