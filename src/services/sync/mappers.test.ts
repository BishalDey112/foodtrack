import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { foodCatalog } from '../../data/foods'
import { createCustomFood } from '../userFoodService'
import { addFoodToDiary } from '../diaryService'
import { createSavedRecipe } from '../recipeService'
import { createWorkout } from '../workoutService'
import { customFoodFromCloud, customFoodToCloud, diaryEntryFromCloud, diaryEntryToCloud, recipeFromCloud, recipeToCloud, workoutFromCloud, workoutToCloud } from './mappers'
import type { CloudSyncRow } from './cloudRepository'

function cloudRow(values: Record<string, unknown>, clientId: string): CloudSyncRow {
  return { id: `db-${clientId}`, user_id: 'user-1', client_id: clientId, created_at: '2026-12-20T00:00:00.000Z', updated_at: '2026-12-21T00:00:00.000Z', deleted_at: null, ...values }
}

describe('local and cloud record mapping', () => {
  beforeEach(() => {
    const storage = new Map<string, string>()
    vi.stubGlobal('window', { localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) } })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('preserves custom food IDs, aliases, servings, and nutrition', () => {
    const food = createCustomFood({ name: 'Test lentils', bengaliName: 'à¦¡à¦¾à¦²', alternativeNames: ['masoor'], category: 'Bengali', preparationMethod: 'Boiled', nutritionPer100g: { caloriesKcal: 111.25, proteinG: 7.6, carbohydratesG: 19.1, fatG: 0.4 }, defaultServing: { label: 'One bowl', grams: 150 } })
    const hydrated = customFoodFromCloud(cloudRow(customFoodToCloud(food), food.id))
    expect(hydrated).toMatchObject({ id: food.id, bengaliName: food.bengaliName, alternativeNames: ['masoor'], defaultServing: { label: 'One bowl', grams: 150 }, nutritionPer100g: food.nutritionPer100g })
  })

  it('preserves recipe ingredients and recalculates saved nutrition', () => {
    const ingredient = foodCatalog[0]
    const draft = { name: 'Test rice meal', category: 'Bengali' as const, preparationMethod: 'Simmered', ingredients: [{ id: 'ingredient-1', foodId: ingredient.id, foodName: ingredient.name, quantityGrams: 200, nutritionPer100g: ingredient.nutritionPer100g }], servingCount: 2 }
    const recipe = createSavedRecipe(draft)
    const hydrated = recipeFromCloud(cloudRow(recipeToCloud(recipe), recipe.id))
    expect(hydrated.ingredients).toEqual(recipe.ingredients)
    expect(hydrated.calculation).toEqual(recipe.calculation)
  })

  it('preserves diary meals, dates, quantity, and nutrition snapshots', () => {
    const entry = addFoodToDiary(foodCatalog[0], 'Lunch', 125.5, '2026-12-23')
    const hydrated = diaryEntryFromCloud(cloudRow(diaryEntryToCloud(entry), entry.id))
    expect(hydrated).toMatchObject({ id: entry.id, meal: 'Lunch', date: entry.date, quantityGrams: 125.5, nutrition: entry.nutrition, nutritionPer100g: entry.nutritionPer100g })
  })

  it('preserves workout category, duration, date, and notes', () => {
    const workout = createWorkout({ name: 'Evening walk', category: 'Walking', durationMinutes: 32.5, date: '2026-12-23', notes: 'Along the river' })
    expect(workoutFromCloud(cloudRow(workoutToCloud(workout), workout.id))).toMatchObject(workout)
  })
})
