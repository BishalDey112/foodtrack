export const workoutCategories = [
  'Walking',
  'Running',
  'Cycling',
  'Strength training',
  'Yoga',
  'Sports',
  'Swimming',
  'Other',
] as const

export type WorkoutCategory = (typeof workoutCategories)[number]
export type WorkoutPeriod = 'Today' | 'Last 7 days' | 'Last 30 days' | 'All time'

export interface WorkoutEntry {
  id: string
  name: string
  category: WorkoutCategory
  durationMinutes: number
  date: string
  notes?: string
  createdAt: string
  updatedAt: string
}

export interface NewWorkout {
  name: string
  category: WorkoutCategory
  durationMinutes: number
  date: string
  notes?: string
}

export interface WorkoutSummary {
  sessionCount: number
  totalMinutes: number
  totalHours: number
  activeDays: number
  categoryMinutes: Record<WorkoutCategory, number>
  week: { date: string; dayLabel: string; sessionCount: number; totalMinutes: number }[]
}
