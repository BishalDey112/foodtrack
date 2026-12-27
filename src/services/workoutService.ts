import { isLocalDateKey, getLocalDateKey, shiftLocalDate } from './dateService'
import { workoutCategories, type NewWorkout, type WorkoutCategory, type WorkoutEntry, type WorkoutPeriod, type WorkoutSummary } from '../types/workout'
import { scopedStorage } from './sync/storageScope'

const workoutsKey = 'foodtrack.workouts.v1'
const validCategories = new Set<string>(workoutCategories)
export interface WorkoutStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

function browserStorage(): WorkoutStorage {
  try { return scopedStorage(window.localStorage) } catch {
    return { getItem: () => null, setItem: () => { throw new Error('Browser storage is unavailable.') } }
  }
}

function isWorkout(value: unknown): value is WorkoutEntry {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<WorkoutEntry>
  return typeof item.id === 'string' && item.id.startsWith('workout-')
    && typeof item.name === 'string' && item.name.trim().length > 0
    && typeof item.category === 'string' && validCategories.has(item.category)
    && typeof item.durationMinutes === 'number' && Number.isFinite(item.durationMinutes) && item.durationMinutes > 0
    && typeof item.date === 'string' && isLocalDateKey(item.date)
    && (item.notes === undefined || typeof item.notes === 'string')
    && typeof item.createdAt === 'string' && Number.isFinite(Date.parse(item.createdAt))
    && typeof item.updatedAt === 'string' && Number.isFinite(Date.parse(item.updatedAt))
}

function readWorkouts(storage: WorkoutStorage): WorkoutEntry[] {
  try {
    const stored = storage.getItem(workoutsKey)
    if (!stored) return []
    const parsed: unknown = JSON.parse(stored)
    if (!Array.isArray(parsed)) return []
    const seen = new Set<string>()
    return parsed.filter((item): item is WorkoutEntry => {
      if (!isWorkout(item) || seen.has(item.id)) return false
      seen.add(item.id)
      return true
    })
  } catch {
    return []
  }
}

function writeWorkouts(storage: WorkoutStorage, workouts: WorkoutEntry[]): void {
  try { storage.setItem(workoutsKey, JSON.stringify(workouts)) } catch {
    throw new Error('Workout changes could not be saved in this browser. Check available storage and try again.')
  }
}

function cleanWorkout(input: NewWorkout): NewWorkout {
  if (!input.name.trim()) throw new Error('Enter a workout name.')
  if (!validCategories.has(input.category)) throw new Error('Choose a valid workout category.')
  if (!Number.isFinite(input.durationMinutes) || input.durationMinutes <= 0) throw new Error('Duration must be greater than zero minutes.')
  if (!isLocalDateKey(input.date)) throw new Error('Choose a valid workout date.')
  return { ...input, name: input.name.trim(), notes: input.notes?.trim() || undefined }
}

export function loadWorkouts(storage: WorkoutStorage = browserStorage()): WorkoutEntry[] {
  return readWorkouts(storage).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
}

export function createWorkout(input: NewWorkout, storage: WorkoutStorage = browserStorage()): WorkoutEntry {
  const clean = cleanWorkout(input)
  const existing = readWorkouts(storage)
  const ids = new Set(existing.map((item) => item.id))
  let id = ''
  do { id = `workout-${globalThis.crypto.randomUUID()}` } while (ids.has(id))
  const now = new Date().toISOString()
  const workout: WorkoutEntry = { ...clean, id, createdAt: now, updatedAt: now }
  writeWorkouts(storage, [...existing, workout])
  return workout
}

export function updateWorkout(id: string, input: NewWorkout, storage: WorkoutStorage = browserStorage()): WorkoutEntry {
  const clean = cleanWorkout(input)
  const workouts = readWorkouts(storage)
  const previous = workouts.find((workout) => workout.id === id)
  if (!previous) throw new Error('This workout could not be found. It may have been deleted.')
  const updated: WorkoutEntry = { ...previous, ...clean, updatedAt: new Date().toISOString() }
  writeWorkouts(storage, workouts.map((workout) => workout.id === id ? updated : workout))
  return updated
}

export function deleteWorkout(id: string, storage: WorkoutStorage = browserStorage()): WorkoutEntry[] {
  const remaining = readWorkouts(storage).filter((workout) => workout.id !== id)
  writeWorkouts(storage, remaining)
  return loadWorkouts(storage)
}

export function replaceWorkouts(workouts: readonly WorkoutEntry[], storage: WorkoutStorage = browserStorage()): WorkoutEntry[] {
  const ids = new Set<string>()
  for (const workout of workouts) {
    if (!isWorkout(workout) || ids.has(workout.id)) throw new Error('Cloud workout data contains an invalid or duplicate item.')
    ids.add(workout.id)
  }
  writeWorkouts(storage, [...workouts])
  return loadWorkouts(storage)
}

export function filterWorkouts(
  workouts: readonly WorkoutEntry[],
  period: WorkoutPeriod = 'All time',
  category: WorkoutCategory | 'All categories' = 'All categories',
  anchorDate = getLocalDateKey(new Date()),
): WorkoutEntry[] {
  if (!isLocalDateKey(anchorDate)) throw new Error('Choose a valid date for workout filtering.')
  let startDate: string | undefined
  if (period === 'Today') startDate = anchorDate
  if (period === 'Last 7 days') startDate = shiftLocalDate(anchorDate, -6)
  if (period === 'Last 30 days') startDate = shiftLocalDate(anchorDate, -29)
  return workouts.filter((workout) => (category === 'All categories' || workout.category === category)
    && (!startDate || workout.date >= startDate)
    && (period === 'All time' || workout.date <= anchorDate))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
}

export function summarizeWorkouts(workouts: readonly WorkoutEntry[], anchorDate = getLocalDateKey(new Date())): WorkoutSummary {
  if (!isLocalDateKey(anchorDate)) throw new Error('Choose a valid date for the activity summary.')
  const totalMinutes = workouts.reduce((total, workout) => total + workout.durationMinutes, 0)
  const categoryMinutes = Object.fromEntries(workoutCategories.map((category) => [category, 0])) as Record<WorkoutCategory, number>
  const activeDateKeys = new Set<string>()
  for (const workout of workouts) {
    categoryMinutes[workout.category] += workout.durationMinutes
    activeDateKeys.add(workout.date)
  }

  const firstDate = shiftLocalDate(anchorDate, -6)
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = shiftLocalDate(firstDate, index)
    const dayEntries = workouts.filter((workout) => workout.date === date)
    return {
      date,
      dayLabel: new Intl.DateTimeFormat('en', { weekday: 'short' }).format(dateFromLocalKey(date)),
      sessionCount: dayEntries.length,
      totalMinutes: dayEntries.reduce((total, workout) => total + workout.durationMinutes, 0),
    }
  })

  return { sessionCount: workouts.length, totalMinutes, totalHours: totalMinutes / 60, activeDays: activeDateKeys.size, categoryMinutes, week }
}

export function isWorkoutCategory(value: string): value is WorkoutCategory {
  return validCategories.has(value)
}

function dateFromLocalKey(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}
