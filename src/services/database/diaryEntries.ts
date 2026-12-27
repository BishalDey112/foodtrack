import { deleteOwnedRecord, insertOwnedRecord, listOwnedRecords, requireNonEmptyName, requireNonNegativeNumber, requirePositiveNumber, updateOwnedRecord, type DatabaseRecord } from './shared'

export interface CloudDiaryEntry { id: string; user_id: string; food_id: string | null; food_name: string; meal_type: string; quantity_grams: number; calories: number; protein: number; carbohydrates: number; fat: number; entry_date: string; created_at: string; updated_at: string }
export type CloudDiaryEntryInput = Omit<CloudDiaryEntry, 'id' | 'user_id' | 'created_at' | 'updated_at'>
export function validateCloudDiaryEntry(entry: CloudDiaryEntryInput): void {
  requireNonEmptyName(entry.food_name, 'Food name')
  if (!['Breakfast', 'Lunch', 'Snacks', 'Dinner', 'Other'].includes(entry.meal_type)) throw new Error('Choose a valid meal.')
  requirePositiveNumber(entry.quantity_grams, 'Quantity')
  const parsedDate = new Date(`${entry.entry_date}T00:00:00Z`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.entry_date) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== entry.entry_date) throw new Error('Enter a valid diary date.')
  for (const key of ['calories', 'protein', 'carbohydrates', 'fat'] as const) requireNonNegativeNumber(entry[key], key)
}
export const listCloudDiaryEntries = () => listOwnedRecords<CloudDiaryEntry & DatabaseRecord>('diary_entries', 'entry_date')
export async function createCloudDiaryEntry(entry: CloudDiaryEntryInput) { validateCloudDiaryEntry(entry); return insertOwnedRecord<CloudDiaryEntryInput & DatabaseRecord>('diary_entries', entry) }
export async function updateCloudDiaryEntry(id: string, entry: CloudDiaryEntryInput) { validateCloudDiaryEntry(entry); return updateOwnedRecord<CloudDiaryEntryInput & DatabaseRecord>('diary_entries', id, entry) }
export const deleteCloudDiaryEntry = (id: string) => deleteOwnedRecord('diary_entries', id)
