import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WorkoutStorage } from './workoutService'
import type { NewWorkout } from '../types/workout'
import { createWorkout, deleteWorkout, filterWorkouts, loadWorkouts, summarizeWorkouts, updateWorkout } from './workoutService'

function memoryStorage(initial?: string): WorkoutStorage & { value: string | null } {
  return { value: initial ?? null, getItem() { return this.value }, setItem(_key, value) { this.value = value } }
}

const walk: NewWorkout = { name: 'Evening walk', category: 'Walking', durationMinutes: 35, date: '2026-12-23', notes: 'Easy route.' }

describe('workout storage and validation', () => {
  let storage: ReturnType<typeof memoryStorage>
  beforeEach(() => { storage = memoryStorage(); vi.stubGlobal('window', { localStorage: storage }) })
  afterEach(() => vi.unstubAllGlobals())

  it('creates a workout with a unique ID and created timestamp', () => {
    const workout = createWorkout(walk)
    expect(workout.id).toMatch(/^workout-/)
    expect(workout.createdAt).toBeTruthy()
    expect(workout.updatedAt).toBe(workout.createdAt)
    expect(loadWorkouts()).toEqual([workout])
  })

  it('edits a workout while preserving its ID and created timestamp', () => {
    const workout = createWorkout(walk)
    const updated = updateWorkout(workout.id, { ...walk, name: 'Longer evening walk', durationMinutes: 50 })
    expect(updated.id).toBe(workout.id)
    expect(updated.createdAt).toBe(workout.createdAt)
    expect(updated.name).toBe('Longer evening walk')
    expect(updated.durationMinutes).toBe(50)
    expect(loadWorkouts()).toEqual([updated])
  })

  it('deletes a workout from saved storage', () => {
    const workout = createWorkout(walk)
    expect(deleteWorkout(workout.id)).toEqual([])
    expect(loadWorkouts()).toEqual([])
  })

  it.each([
    [{ ...walk, durationMinutes: 0 }, 'Duration must be greater than zero minutes.'],
    [{ ...walk, durationMinutes: -10 }, 'Duration must be greater than zero minutes.'],
    [{ ...walk, name: ' ' }, 'Enter a workout name.'],
    [{ ...walk, date: '2026-02-30' }, 'Choose a valid workout date.'],
  ])('rejects invalid workout data', (input, message) => {
    expect(() => createWorkout(input as NewWorkout)).toThrow(message as string)
  })

  it('persists workout records after reloading from storage', () => {
    const workout = createWorkout(walk)
    const reloaded = memoryStorage(storage.value ?? undefined)
    vi.stubGlobal('window', { localStorage: reloaded })
    expect(loadWorkouts()).toEqual([workout])
  })

  it('handles malformed and invalid workout storage without crashing', () => {
    storage.value = '[broken'
    expect(loadWorkouts()).toEqual([])
    storage.value = JSON.stringify([{ ...createWorkout(walk), durationMinutes: -2 }, { ...createWorkout(walk), date: 'bad-date' }])
    expect(loadWorkouts()).toEqual([])
  })
})

describe('workout history filters and summaries', () => {
  let storage: ReturnType<typeof memoryStorage>
  beforeEach(() => { storage = memoryStorage(); vi.stubGlobal('window', { localStorage: storage }) })
  afterEach(() => vi.unstubAllGlobals())

  function createEntries() {
    createWorkout(walk)
    createWorkout({ name: 'Yoga practice', category: 'Yoga', durationMinutes: 45, date: '2026-12-22' })
    createWorkout({ name: 'Weekend ride', category: 'Cycling', durationMinutes: 70, date: '2026-12-17' })
    createWorkout({ name: 'Old swim', category: 'Swimming', durationMinutes: 30, date: '2026-11-01' })
    return loadWorkouts()
  }

  it('filters workout history by today, 7 days, 30 days, and all time', () => {
    const entries = createEntries()
    expect(filterWorkouts(entries, 'Today', 'All categories', '2026-12-23')).toHaveLength(1)
    expect(filterWorkouts(entries, 'Last 7 days', 'All categories', '2026-12-23')).toHaveLength(3)
    expect(filterWorkouts(entries, 'Last 30 days', 'All categories', '2026-12-23')).toHaveLength(3)
    expect(filterWorkouts(entries, 'All time', 'All categories', '2026-12-23')).toHaveLength(4)
  })

  it('filters workout history by category', () => {
    const entries = createEntries()
    expect(filterWorkouts(entries, 'All time', 'Yoga', '2026-12-23').map((entry) => entry.name)).toEqual(['Yoga practice'])
  })

  it('calculates total sessions, minutes, hours, active days, and category breakdown', () => {
    const summary = summarizeWorkouts(createEntries(), '2026-12-23')
    expect(summary.sessionCount).toBe(4)
    expect(summary.totalMinutes).toBe(180)
    expect(summary.totalHours).toBe(3)
    expect(summary.activeDays).toBe(4)
    expect(summary.categoryMinutes).toMatchObject({ Walking: 35, Yoga: 45, Cycling: 70, Swimming: 30 })
  })

  it('builds weekly activity data from actual entries', () => {
    const summary = summarizeWorkouts(createEntries(), '2026-12-23')
    expect(summary.week).toHaveLength(7)
    expect(summary.week.map((day) => day.totalMinutes)).toEqual([70, 0, 0, 0, 0, 45, 35])
    expect(summary.week.reduce((total, day) => total + day.sessionCount, 0)).toBe(3)
  })

  it('provides dashboard workout summaries from the saved entries', () => {
    const todayEntries = filterWorkouts(createEntries(), 'Today', 'All categories', '2026-12-23')
    expect(summarizeWorkouts(todayEntries, '2026-12-23')).toMatchObject({ sessionCount: 1, totalMinutes: 35, totalHours: 35 / 60, activeDays: 1 })
  })
})
