import { deleteOwnedRecord, insertOwnedRecord, listOwnedRecords, requireNonEmptyName, requirePositiveNumber, updateOwnedRecord, type DatabaseRecord } from './shared'

export interface CloudWorkout { id: string; user_id: string; name: string; category: string; duration_minutes: number; workout_date: string; notes: string | null; created_at: string; updated_at: string }
export type CloudWorkoutInput = Omit<CloudWorkout, 'id' | 'user_id' | 'created_at' | 'updated_at'>
export function validateCloudWorkout(workout: CloudWorkoutInput): void {
  requireNonEmptyName(workout.name, 'Workout name')
  requireNonEmptyName(workout.category, 'Workout category')
  requirePositiveNumber(workout.duration_minutes, 'Duration')
  const parsedDate = new Date(`${workout.workout_date}T00:00:00Z`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(workout.workout_date) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== workout.workout_date) throw new Error('Enter a valid workout date.')
}
export const listCloudWorkouts = () => listOwnedRecords<CloudWorkout & DatabaseRecord>('workouts', 'workout_date')
export async function createCloudWorkout(workout: CloudWorkoutInput) { validateCloudWorkout(workout); return insertOwnedRecord<CloudWorkoutInput & DatabaseRecord>('workouts', workout) }
export async function updateCloudWorkout(id: string, workout: CloudWorkoutInput) { validateCloudWorkout(workout); return updateOwnedRecord<CloudWorkoutInput & DatabaseRecord>('workouts', id, workout) }
export const deleteCloudWorkout = (id: string) => deleteOwnedRecord('workouts', id)
