import type { NutritionPer100g } from '../types/food'

export interface CalculatedNutrition {
  caloriesKcal: number
  proteinG: number
  carbohydratesG: number
  fatG: number
}

/** Scale each per-100 g nutrient by the requested positive gram quantity. */
export function calculateNutrition(per100g: NutritionPer100g, quantityGrams: number): CalculatedNutrition {
  if (!Number.isFinite(quantityGrams) || quantityGrams <= 0) {
    throw new RangeError('Quantity must be a positive number of grams.')
  }

  const scale = quantityGrams / 100
  return {
    caloriesKcal: per100g.caloriesKcal * scale,
    proteinG: per100g.proteinG * scale,
    carbohydratesG: per100g.carbohydratesG * scale,
    fatG: per100g.fatG * scale,
  }
}

/** Parse a text field without letting empty, non-numeric, or non-positive values through. */
export function parseQuantityGrams(input: string): { value: number; error: null } | { value: null; error: string } {
  const trimmed = input.trim()
  if (!trimmed) return { value: null, error: 'Enter a quantity in grams.' }

  const value = Number(trimmed)
  if (!Number.isFinite(value)) return { value: null, error: 'Enter a valid number of grams.' }
  if (value <= 0) return { value: null, error: 'Quantity must be greater than 0 g.' }
  return { value, error: null }
}
