import type { CalculatedNutrition } from '../services/nutritionCalculator'
import type { FoodCategory, NutritionPer100g } from './food'

export interface RecipeIngredient {
  id: string
  foodId: string
  foodName: string
  bengaliName?: string
  quantityGrams: number
  nutritionPer100g: NutritionPer100g
}

export interface RecipeDraft {
  name: string
  bengaliName?: string
  category: FoodCategory
  preparationMethod: string
  ingredients: RecipeIngredient[]
  finalCookedWeightGrams?: number
  servingCount: number
  servingWeightGrams?: number
}

export interface RecipeCalculation {
  totalNutrition: CalculatedNutrition
  ingredientWeightGrams: number
  effectiveFinishedWeightGrams: number
  usedEstimatedFinishedWeight: boolean
  nutritionPer100g: NutritionPer100g
  servingCount: number
  servingWeightGrams: number
  nutritionPerServing: CalculatedNutrition
}

export interface SavedRecipe extends RecipeDraft {
  id: string
  calculation: RecipeCalculation
  createdAt: string
  updatedAt: string
}
