import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  currentUserId: vi.fn(),
  from: vi.fn(), select: vi.fn(), upsert: vi.fn(), update: vi.fn(), eq: vi.fn(), range: vi.fn(), maybeSingle: vi.fn(),
  listed: [] as Record<string, unknown>[],
  existing: null as Record<string, unknown> | null,
}))

vi.mock('../database/shared', () => ({ currentUserId: db.currentUserId }))
vi.mock('../supabaseClient', () => ({ requireSupabaseClient: () => ({ from: db.from }) }))

import { listCloudRows, tombstoneCloudRow, upsertCloudRow } from './cloudRepository'

describe('user-scoped cloud repository', () => {
  beforeEach(() => {
    db.currentUserId.mockReset().mockResolvedValue('user-123')
    db.select.mockReset(); db.upsert.mockReset().mockResolvedValue({ error: null }); db.update.mockReset()
    db.eq.mockReset(); db.range.mockReset(); db.maybeSingle.mockReset()
    db.existing = null
    db.listed = [{ id: 'db-1', user_id: 'user-123', client_id: 'custom-1', deleted_at: null }]
    const builder: Record<string, unknown> = {}
    builder.select = db.select.mockImplementation(() => builder)
    builder.upsert = db.upsert
    builder.update = db.update.mockImplementation(() => builder)
    builder.eq = db.eq.mockImplementation(() => builder)
    builder.range = db.range.mockImplementation(() => builder)
    builder.maybeSingle = db.maybeSingle.mockImplementation(async () => ({ data: db.existing, error: null }))
    builder.then = (resolve: (value: unknown) => unknown) => Promise.resolve({ data: db.listed, error: null }).then(resolve)
    db.from.mockReset().mockImplementation(() => builder)
  })

  it('scopes list reads to the current authenticated user', async () => {
    await expect(listCloudRows('custom_foods')).resolves.toEqual(db.listed)
    expect(db.from).toHaveBeenCalledWith('custom_foods')
    expect(db.eq).toHaveBeenCalledWith('user_id', 'user-123')
    expect(db.range).toHaveBeenCalledWith(0, 499)
  })

  it('upserts using the user and stable client ID conflict key', async () => {
    await upsertCloudRow('workouts', 'workout-local-id', { name: 'Walk', duration_minutes: 20 })
    expect(db.upsert).toHaveBeenCalledWith(expect.objectContaining({ user_id: 'user-123', client_id: 'workout-local-id', name: 'Walk', deleted_at: null }), { onConflict: 'user_id,client_id' })
  })

  it('does not let a stale offline write revive a newer cloud tombstone', async () => {
    db.existing = { updated_at: '2026-12-24T12:00:00.000Z', deleted_at: '2026-12-24T12:00:00.000Z' }
    await upsertCloudRow('recipes', 'recipe-local-id', { name: 'Stale recipe', updated_at: '2026-12-24T11:00:00.000Z' })
    expect(db.upsert).not.toHaveBeenCalled()
  })

  it('soft-deletes by owner and stable ID, preserving a cross-device tombstone', async () => {
    await tombstoneCloudRow('recipes', 'recipe-local-id')
    expect(db.update).toHaveBeenCalledWith(expect.objectContaining({ deleted_at: expect.any(String), updated_at: expect.any(String) }))
    expect(db.eq).toHaveBeenNthCalledWith(1, 'user_id', 'user-123')
    expect(db.eq).toHaveBeenNthCalledWith(2, 'client_id', 'recipe-local-id')
  })
})
