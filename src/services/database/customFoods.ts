import { deleteOwnedRecord, insertOwnedRecord, listOwnedRecords, requireNonEmptyName, requireNonNegativeNumber, requirePositiveNumber, updateOwnedRecord, type DatabaseRecord } from './shared'

export interface CloudCustomFood { id: string; user_id: string; name: string; bengali_name: string | null; aliases: string[]; category: string; preparation: string; calories: number; protein: number; carbohydrates: number; fat: number; default_serving: number; created_at: string; updated_at: string }
export type CloudCustomFoodInput = Omit<CloudCustomFood, 'id' | 'user_id' | 'created_at' | 'updated_at'>
export function validateCloudCustomFood(food: CloudCustomFoodInput): void {
  requireNonEmptyName(food.name, 'Food name')
  requireNonEmptyName(food.category, 'Food category')
  if (!Array.isArray(food.aliases) || food.aliases.some((alias) => typeof alias !== 'string')) throw new Error('Food aliases must be a list of names.')
  for (const key of ['calories', 'protein', 'carbohydrates', 'fat'] as const) requireNonNegativeNumber(food[key], key)
  requirePositiveNumber(food.default_serving, 'Default serving')
}
export const listCloudCustomFoods = () => listOwnedRecords<CloudCustomFood & DatabaseRecord>('custom_foods', 'updated_at')
export async function createCloudCustomFood(food: CloudCustomFoodInput) { validateCloudCustomFood(food); return insertOwnedRecord<CloudCustomFoodInput & DatabaseRecord>('custom_foods', food) }
export async function updateCloudCustomFood(id: string, food: CloudCustomFoodInput) { validateCloudCustomFood(food); return updateOwnedRecord<CloudCustomFoodInput & DatabaseRecord>('custom_foods', id, food) }
export const deleteCloudCustomFood = (id: string) => deleteOwnedRecord('custom_foods', id)
