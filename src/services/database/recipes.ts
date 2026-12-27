import { deleteOwnedRecord, insertOwnedRecord, listOwnedRecords, requireNonEmptyName, requireNonNegativeNumber, requirePositiveNumber, updateOwnedRecord, type DatabaseRecord } from './shared'

export interface CloudRecipe { id: string; user_id: string; name: string; bengali_name: string | null; ingredients: unknown[]; final_cooked_weight: number | null; serving_count: number; serving_weight: number | null; calories: number; protein: number; carbohydrates: number; fat: number; created_at: string; updated_at: string }
export type CloudRecipeInput = Omit<CloudRecipe, 'id' | 'user_id' | 'created_at' | 'updated_at'>
export function validateCloudRecipe(recipe: CloudRecipeInput): void {
  requireNonEmptyName(recipe.name, 'Recipe name')
  if (!Array.isArray(recipe.ingredients) || recipe.ingredients.length === 0) throw new Error('Add at least one recipe ingredient.')
  if (recipe.final_cooked_weight !== null) requirePositiveNumber(recipe.final_cooked_weight, 'Final cooked weight')
  requirePositiveNumber(recipe.serving_count, 'Serving count')
  if (recipe.serving_weight !== null) requirePositiveNumber(recipe.serving_weight, 'Serving weight')
  for (const key of ['calories', 'protein', 'carbohydrates', 'fat'] as const) requireNonNegativeNumber(recipe[key], key)
}
export const listCloudRecipes = () => listOwnedRecords<CloudRecipe & DatabaseRecord>('recipes', 'updated_at')
export async function createCloudRecipe(recipe: CloudRecipeInput) { validateCloudRecipe(recipe); return insertOwnedRecord<CloudRecipeInput & DatabaseRecord>('recipes', recipe) }
export async function updateCloudRecipe(id: string, recipe: CloudRecipeInput) { validateCloudRecipe(recipe); return updateOwnedRecord<CloudRecipeInput & DatabaseRecord>('recipes', id, recipe) }
export const deleteCloudRecipe = (id: string) => deleteOwnedRecord('recipes', id)
