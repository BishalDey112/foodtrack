import type { CalculatedNutrition } from '../services/nutritionCalculator'
import type { NutritionPer100g } from './food'

export const mealTypes = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'] as const
export type MealType = (typeof mealTypes)[number]

export interface FoodDiaryEntry {
  id: string
  date: string
  foodId: string
  foodName: string
  bengaliName?: string
  meal: MealType
  quantityGrams: number
  nutritionPer100g: NutritionPer100g
  nutrition: CalculatedNutrition
  createdAt: string
  updatedAt?: string
}

export type DailyNutritionSummary = CalculatedNutrition & {
  foodCount: number
  mealCalories: Record<MealType, number>
}
