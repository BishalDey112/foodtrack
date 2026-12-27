import { calculateNutrition, type CalculatedNutrition } from './nutritionCalculator'
import type { RecipeCalculation, RecipeDraft, SavedRecipe } from '../types/recipe'
import type { Food, NutritionPer100g } from '../types/food'
import type { RecipeIngredient } from '../types/recipe'

const zeroNutrition: CalculatedNutrition = { caloriesKcal: 0, proteinG: 0, carbohydratesG: 0, fatG: 0 }

function addNutrition(total: CalculatedNutrition, value: CalculatedNutrition): CalculatedNutrition {
  return {
    caloriesKcal: total.caloriesKcal + value.caloriesKcal,
    proteinG: total.proteinG + value.proteinG,
    carbohydratesG: total.carbohydratesG + value.carbohydratesG,
    fatG: total.fatG + value.fatG,
  }
}

export function addRecipeIngredient(ingredients: readonly RecipeIngredient[], food: Food, quantityGrams = food.defaultServing.grams): RecipeIngredient[] {
  if (!Number.isFinite(quantityGrams) || quantityGrams <= 0) throw new Error('Ingredient quantity must be greater than zero grams.')
  const usedIds = new Set(ingredients.map((ingredient) => ingredient.id))
  let id = ''
  do { id = `ingredient-${globalThis.crypto.randomUUID()}` } while (usedIds.has(id))
  const ingredient: RecipeIngredient = {
    id,
    foodId: food.id,
    foodName: food.name,
    ...(food.bengaliName ? { bengaliName: food.bengaliName } : {}),
    quantityGrams,
    nutritionPer100g: { ...food.nutritionPer100g },
  }
  return [...ingredients, ingredient]
}

export function removeRecipeIngredient(ingredients: readonly RecipeIngredient[], ingredientId: string): RecipeIngredient[] {
  return ingredients.filter((ingredient) => ingredient.id !== ingredientId)
}

export function updateRecipeIngredientQuantity(ingredients: readonly RecipeIngredient[], ingredientId: string, quantityGrams: number): RecipeIngredient[] {
  if (!Number.isFinite(quantityGrams) || quantityGrams <= 0) throw new Error('Ingredient quantity must be greater than zero grams.')
  return ingredients.map((ingredient) => ingredient.id === ingredientId ? { ...ingredient, quantityGrams } : ingredient)
}

export function calculateRecipe(draft: RecipeDraft): RecipeCalculation {
  if (!draft.name.trim()) throw new Error('Enter a recipe name.')
  if (draft.ingredients.length === 0) throw new Error('Add at least one ingredient.')
  if (!Number.isFinite(draft.servingCount) || draft.servingCount <= 0) throw new Error('Enter a serving count greater than zero.')
  if (draft.servingWeightGrams !== undefined && (!Number.isFinite(draft.servingWeightGrams) || draft.servingWeightGrams <= 0)) throw new Error('Serving weight must be greater than zero grams.')
  if (draft.finalCookedWeightGrams !== undefined && (!Number.isFinite(draft.finalCookedWeightGrams) || draft.finalCookedWeightGrams <= 0)) throw new Error('Final cooked weight must be greater than zero grams.')

  const ingredientIds = new Set<string>()
  const totalNutrition = draft.ingredients.reduce((total, ingredient) => {
    if (!ingredient.id || ingredientIds.has(ingredient.id)) throw new Error('Recipe ingredients must have unique IDs.')
    ingredientIds.add(ingredient.id)
    if (!ingredient.foodName.trim() || !ingredient.foodId) throw new Error('Each recipe ingredient needs a food name and ID.')
    if (!Number.isFinite(ingredient.quantityGrams) || ingredient.quantityGrams <= 0) throw new Error(`Enter a positive quantity for ${ingredient.foodName}.`)
    if (Object.values(ingredient.nutritionPer100g).some((value) => !Number.isFinite(value) || value < 0)) throw new Error(`Nutrition data for ${ingredient.foodName} is invalid.`)
    return addNutrition(total, calculateNutrition(ingredient.nutritionPer100g, ingredient.quantityGrams))
  }, { ...zeroNutrition })
  const ingredientWeightGrams = draft.ingredients.reduce((total, ingredient) => total + ingredient.quantityGrams, 0)
  if (!Number.isFinite(ingredientWeightGrams) || ingredientWeightGrams <= 0) throw new Error('Ingredient weight must be greater than zero.')

  const usedEstimatedFinishedWeight = draft.finalCookedWeightGrams === undefined
  const effectiveFinishedWeightGrams = draft.finalCookedWeightGrams ?? ingredientWeightGrams
  const nutritionPer100g: NutritionPer100g = {
    caloriesKcal: totalNutrition.caloriesKcal * 100 / effectiveFinishedWeightGrams,
    proteinG: totalNutrition.proteinG * 100 / effectiveFinishedWeightGrams,
    carbohydratesG: totalNutrition.carbohydratesG * 100 / effectiveFinishedWeightGrams,
    fatG: totalNutrition.fatG * 100 / effectiveFinishedWeightGrams,
  }
  const servingCount = draft.servingWeightGrams === undefined
    ? draft.servingCount
    : effectiveFinishedWeightGrams / draft.servingWeightGrams
  const servingWeightGrams = draft.servingWeightGrams ?? effectiveFinishedWeightGrams / draft.servingCount
  const nutritionPerServing = calculateNutrition(nutritionPer100g, servingWeightGrams)

  return {
    totalNutrition,
    ingredientWeightGrams,
    effectiveFinishedWeightGrams,
    usedEstimatedFinishedWeight,
    nutritionPer100g,
    servingCount,
    servingWeightGrams,
    nutritionPerServing,
  }
}

export function createSavedRecipe(draft: RecipeDraft, now = new Date(), usedIds: ReadonlySet<string> = new Set()): SavedRecipe {
  let id = ''
  do { id = `recipe-${globalThis.crypto.randomUUID()}` } while (usedIds.has(id))
  return {
    ...draft,
    id,
    bengaliName: draft.bengaliName?.trim() || undefined,
    calculation: calculateRecipe(draft),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  }
}
