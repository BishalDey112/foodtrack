import { describe, expect, it } from 'vitest'
import { validateCloudCustomFood } from './customFoods'
import { validateCloudRecipe } from './recipes'
import { validateCloudDiaryEntry } from './diaryEntries'
import { validateCloudWorkout } from './workouts'

describe('cloud database input validation', () => {
  it('rejects empty food names and negative nutrition', () => {
    const food = { name: '', bengali_name: null, aliases: [], category: 'Bengali', preparation: '', calories: 0, protein: 0, carbohydrates: 0, fat: 0, default_serving: 100 }
    expect(() => validateCloudCustomFood(food)).toThrow(/Food name/)
    expect(() => validateCloudCustomFood({ ...food, name: 'Rice', calories: -1 })).toThrow(/calories/)
  })
  it('validates recipe ingredients, weight, and nutrition values', () => {
    const recipe = { name: 'Khichuri', bengali_name: null, ingredients: [], final_cooked_weight: null, serving_count: 1, serving_weight: null, calories: 0, protein: 0, carbohydrates: 0, fat: 0 }
    expect(() => validateCloudRecipe(recipe)).toThrow(/ingredient/)
    expect(() => validateCloudRecipe({ ...recipe, ingredients: [{ food: 'rice' }], serving_count: 0 })).toThrow(/Serving count/)
  })
  it('validates diary quantity, meal, and date', () => {
    const entry = { food_name: 'Rice', meal_type: 'Breakfast', quantity_grams: 0, calories: 130, protein: 2.5, carbohydrates: 28, fat: 0.3, entry_date: '2026-12-23', food_id: null }
    expect(() => validateCloudDiaryEntry(entry)).toThrow(/Quantity/)
    expect(() => validateCloudDiaryEntry({ ...entry, quantity_grams: 100, meal_type: 'Brunch' })).toThrow(/meal/)
    expect(() => validateCloudDiaryEntry({ ...entry, quantity_grams: 100, entry_date: 'bad' })).toThrow(/date/)
  })
  it('validates workout names, positive duration, and date', () => {
    const workout = { name: 'Walk', category: 'Walking', duration_minutes: 30, workout_date: '2026-12-23', notes: null }
    expect(() => validateCloudWorkout({ ...workout, duration_minutes: 0 })).toThrow(/Duration/)
    expect(() => validateCloudWorkout({ ...workout, name: '  ' })).toThrow(/Workout name/)
    expect(() => validateCloudWorkout({ ...workout, workout_date: 'bad' })).toThrow(/date/)
  })
})
