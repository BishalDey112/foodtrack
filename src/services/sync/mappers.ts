import { foodCategories, type CustomFood, type NutritionPer100g } from '../../types/food'
import type { FoodDiaryEntry, MealType } from '../../types/diary'
import type { RecipeDraft, RecipeIngredient, SavedRecipe } from '../../types/recipe'
import { mealTypes } from '../../types/diary'
import { workoutCategories, type WorkoutEntry } from '../../types/workout'
import { calculateRecipe } from '../recipeService'
import type { CloudSyncRow } from './cloudRepository'

export type CloudPayload = Record<string, unknown>

function number(value: unknown, field: string): number {
  const result = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(result)) throw new Error(`Cloud record has an invalid ${field}.`)
  return result
}

function text(value: unknown, field: string): string {
  if (typeof value !== 'string') throw new Error(`Cloud record has an invalid ${field}.`)
  return value
}

function nutritionFromRow(row: Record<string, unknown>): NutritionPer100g {
  return {
    caloriesKcal: number(row.calories, 'calories'),
    proteinG: number(row.protein, 'protein'),
    carbohydratesG: number(row.carbohydrates, 'carbohydrates'),
    fatG: number(row.fat, 'fat'),
  }
}

function nutritionToRow(value: NutritionPer100g) {
  return { calories: value.caloriesKcal, protein: value.proteinG, carbohydrates: value.carbohydratesG, fat: value.fatG }
}

function validCategory(value: unknown): CustomFood['category'] {
  if (typeof value !== 'string' || !(foodCategories as readonly string[]).includes(value)) throw new Error('Cloud record has an unsupported food category.')
  return value as CustomFood['category']
}

export function customFoodToCloud(food: CustomFood): CloudPayload {
  return {
    name: food.name, bengali_name: food.bengaliName ?? null, aliases: food.alternativeNames,
    category: food.category, preparation: food.preparationMethod,
    ...nutritionToRow(food.nutritionPer100g), default_serving: food.defaultServing.grams,
    default_serving_label: food.defaultServing.label, created_at: food.createdAt,
    updated_at: food.updatedAt, deleted_at: null,
  }
}

export function customFoodFromCloud(row: CloudSyncRow): CustomFood {
  const aliases = row.aliases
  if (!Array.isArray(aliases) || !aliases.every((alias) => typeof alias === 'string')) throw new Error('Cloud custom food has invalid aliases.')
  return {
    id: text(row.client_id, 'custom food ID'), name: text(row.name, 'custom food name'),
    ...(typeof row.bengali_name === 'string' ? { bengaliName: row.bengali_name } : {}),
    alternativeNames: aliases, category: validCategory(row.category),
    preparationMethod: text(row.preparation, 'preparation'), nutritionPer100g: nutritionFromRow(row),
    defaultServing: { label: text(row.default_serving_label, 'serving label'), grams: number(row.default_serving, 'serving size') },
    nutritionReference: { name: 'User-entered estimate', url: '', note: 'Nutrition values were entered by the user and have not been independently verified.' },
    isEstimate: true, origin: 'custom', createdAt: text(row.created_at, 'creation time'), updatedAt: text(row.updated_at, 'update time'),
  }
}

export function recipeToCloud(recipe: SavedRecipe): CloudPayload {
  return {
    name: recipe.name, bengali_name: recipe.bengaliName ?? null, ingredients: recipe.ingredients,
    final_cooked_weight: recipe.finalCookedWeightGrams ?? null, serving_count: recipe.servingCount,
    serving_weight: recipe.servingWeightGrams ?? recipe.calculation.servingWeightGrams,
    ...nutritionToRow(recipe.calculation.nutritionPer100g), category: recipe.category,
    preparation: recipe.preparationMethod, created_at: recipe.createdAt, updated_at: recipe.updatedAt, deleted_at: null,
  }
}

function isRecipeIngredient(value: unknown): value is RecipeIngredient {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<RecipeIngredient>
  return typeof item.id === 'string' && typeof item.foodId === 'string' && typeof item.foodName === 'string'
    && typeof item.quantityGrams === 'number' && Number.isFinite(item.quantityGrams) && item.quantityGrams > 0
    && !!item.nutritionPer100g && Object.values(item.nutritionPer100g).every((amount) => typeof amount === 'number' && Number.isFinite(amount) && amount >= 0)
}

export function recipeFromCloud(row: CloudSyncRow): SavedRecipe {
  if (!Array.isArray(row.ingredients) || !row.ingredients.every(isRecipeIngredient)) throw new Error('Cloud recipe has invalid ingredients.')
  const category = validCategory(row.category)
  const draft: RecipeDraft = {
    name: text(row.name, 'recipe name'), ...(typeof row.bengali_name === 'string' ? { bengaliName: row.bengali_name } : {}),
    category, preparationMethod: text(row.preparation, 'preparation'), ingredients: row.ingredients,
    ...(row.final_cooked_weight === null ? {} : { finalCookedWeightGrams: number(row.final_cooked_weight, 'cooked weight') }),
    servingCount: number(row.serving_count, 'serving count'),
    ...(row.serving_weight === null ? {} : { servingWeightGrams: number(row.serving_weight, 'serving weight') }),
  }
  return { ...draft, id: text(row.client_id, 'recipe ID'), calculation: calculateRecipe(draft), createdAt: text(row.created_at, 'creation time'), updatedAt: text(row.updated_at, 'update time') }
}

export function diaryEntryToCloud(entry: FoodDiaryEntry): CloudPayload {
  return {
    food_id: entry.foodId || null, food_name: entry.foodName, bengali_name: entry.bengaliName ?? null,
    meal_type: entry.meal, quantity_grams: entry.quantityGrams, ...nutritionToRow(entry.nutrition),
    nutrition_per_100g: entry.nutritionPer100g, entry_date: entry.date, created_at: entry.createdAt,
    updated_at: entry.updatedAt ?? entry.createdAt, deleted_at: null,
  }
}

export function diaryEntryFromCloud(row: CloudSyncRow): FoodDiaryEntry {
  if (typeof row.meal_type !== 'string' || !(mealTypes as readonly string[]).includes(row.meal_type)) throw new Error('Cloud diary entry has an invalid meal.')
  const quantityGrams = number(row.quantity_grams, 'quantity')
  const per100 = row.nutrition_per_100g as Record<string, unknown> | null
  let nutritionPer100g: NutritionPer100g
  if (per100) nutritionPer100g = { caloriesKcal: number(per100.caloriesKcal, 'snapshot calories'), proteinG: number(per100.proteinG, 'snapshot protein'), carbohydratesG: number(per100.carbohydratesG, 'snapshot carbohydrates'), fatG: number(per100.fatG, 'snapshot fat') }
  else {
    const snapshot = nutritionFromRow(row)
    nutritionPer100g = { caloriesKcal: snapshot.caloriesKcal * 100 / quantityGrams, proteinG: snapshot.proteinG * 100 / quantityGrams, carbohydratesG: snapshot.carbohydratesG * 100 / quantityGrams, fatG: snapshot.fatG * 100 / quantityGrams }
  }
  return {
    id: text(row.client_id, 'diary entry ID'), date: text(row.entry_date, 'diary date'), foodId: typeof row.food_id === 'string' && row.food_id ? row.food_id : `unlinked-${text(row.client_id, 'diary entry ID')}`,
    foodName: text(row.food_name, 'food name'), ...(typeof row.bengali_name === 'string' ? { bengaliName: row.bengali_name } : {}),
    meal: row.meal_type as MealType, quantityGrams, nutritionPer100g,
    nutrition: { caloriesKcal: number(row.calories, 'calories'), proteinG: number(row.protein, 'protein'), carbohydratesG: number(row.carbohydrates, 'carbohydrates'), fatG: number(row.fat, 'fat') },
    createdAt: text(row.created_at, 'creation time'), updatedAt: text(row.updated_at, 'update time'),
  }
}

export function workoutToCloud(workout: WorkoutEntry): CloudPayload {
  return { name: workout.name, category: workout.category, duration_minutes: workout.durationMinutes, workout_date: workout.date, notes: workout.notes ?? null, created_at: workout.createdAt, updated_at: workout.updatedAt, deleted_at: null }
}

export function workoutFromCloud(row: CloudSyncRow): WorkoutEntry {
  if (typeof row.category !== 'string' || !(workoutCategories as readonly string[]).includes(row.category)) throw new Error('Cloud workout has an invalid category.')
  return {
    id: text(row.client_id, 'workout ID'), name: text(row.name, 'workout name'), category: row.category as WorkoutEntry['category'],
    durationMinutes: number(row.duration_minutes, 'workout duration'), date: text(row.workout_date, 'workout date'),
    ...(typeof row.notes === 'string' && row.notes ? { notes: row.notes } : {}),
    createdAt: text(row.created_at, 'creation time'), updatedAt: text(row.updated_at, 'update time'),
  }
}
