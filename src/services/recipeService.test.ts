import { describe, expect, it } from 'vitest'
import { foodCatalog } from '../data/foods'
import { calculateNutrition } from './nutritionCalculator'
import { addRecipeIngredient, calculateRecipe, createSavedRecipe, removeRecipeIngredient, updateRecipeIngredientQuantity } from './recipeService'
import { getAvailableFoods, searchFoods } from './foodService'
import type { RecipeDraft } from '../types/recipe'

function baseDraft(): RecipeDraft {
  return {
    name: 'Rice and fish bowl',
    category: 'Bengali',
    preparationMethod: 'Cooked at home.',
    ingredients: [
      { id: 'rice', foodId: 'bhaat', foodName: 'Cooked rice', quantityGrams: 200, nutritionPer100g: { caloriesKcal: 130, proteinG: 2.7, carbohydratesG: 28, fatG: 0.3 } },
      { id: 'fish', foodId: 'fish', foodName: 'Fish', quantityGrams: 100, nutritionPer100g: { caloriesKcal: 100, proteinG: 10, carbohydratesG: 20, fatG: 2 } },
    ],
    servingCount: 2,
  }
}

describe('recipe ingredients and nutrition', () => {
  it('adds ingredients from a food record with a nutrition snapshot', () => {
    const ingredients = addRecipeIngredient([], foodCatalog[0], 125)
    expect(ingredients).toHaveLength(1)
    expect(ingredients[0]).toMatchObject({ foodId: foodCatalog[0].id, quantityGrams: 125, nutritionPer100g: foodCatalog[0].nutritionPer100g })
  })

  it('removes a selected ingredient', () => {
    const ingredients = addRecipeIngredient([], foodCatalog[0], 100)
    expect(removeRecipeIngredient(ingredients, ingredients[0].id)).toEqual([])
  })

  it('updates ingredient quantity with validation', () => {
    const ingredients = addRecipeIngredient([], foodCatalog[0], 100)
    expect(updateRecipeIngredientQuantity(ingredients, ingredients[0].id, 250)[0].quantityGrams).toBe(250)
    expect(() => updateRecipeIngredientQuantity(ingredients, ingredients[0].id, 0)).toThrow('Ingredient quantity must be greater than zero grams.')
  })

  it('calculates total recipe nutrition and per-100 g values using the ingredient weight estimate', () => {
    const result = calculateRecipe(baseDraft())
    expect(result.totalNutrition).toEqual({ caloriesKcal: 360, proteinG: 15.4, carbohydratesG: 76, fatG: 2.6 })
    expect(result.ingredientWeightGrams).toBe(300)
    expect(result.effectiveFinishedWeightGrams).toBe(300)
    expect(result.usedEstimatedFinishedWeight).toBe(true)
    expect(result.nutritionPer100g).toEqual({ caloriesKcal: 120, proteinG: 5.133333333333334, carbohydratesG: 25.333333333333332, fatG: 0.8666666666666667 })
  })

  it('uses the final cooked weight for per-100 g nutrition and the portion count', () => {
    const result = calculateRecipe({ ...baseDraft(), finalCookedWeightGrams: 240 })
    expect(result.usedEstimatedFinishedWeight).toBe(false)
    expect(result.effectiveFinishedWeightGrams).toBe(240)
    expect(result.nutritionPer100g.caloriesKcal).toBe(150)
    expect(result.servingWeightGrams).toBe(120)
    expect(result.nutritionPerServing.caloriesKcal).toBe(180)
  })

  it('calculates a defined serving weight from cooked recipe nutrition', () => {
    const result = calculateRecipe({ ...baseDraft(), finalCookedWeightGrams: 240, servingWeightGrams: 60 })
    expect(result.servingCount).toBe(4)
    expect(result.nutritionPerServing.caloriesKcal).toBe(90)
  })

  it('rejects missing ingredients and invalid final or serving weights', () => {
    expect(() => calculateRecipe({ ...baseDraft(), ingredients: [] })).toThrow('Add at least one ingredient.')
    expect(() => calculateRecipe({ ...baseDraft(), finalCookedWeightGrams: 0 })).toThrow('Final cooked weight must be greater than zero grams.')
    expect(() => calculateRecipe({ ...baseDraft(), servingWeightGrams: -2 })).toThrow('Serving weight must be greater than zero grams.')
  })

  it('makes a saved recipe searchable and selectable by the existing food calculator', () => {
    const recipe = createSavedRecipe({ ...baseDraft(), finalCookedWeightGrams: 240 })
    const recipeFood = getAvailableFoods([], [recipe]).find((food) => food.id === recipe.id)!
    expect(searchFoods([recipeFood], 'rice and fish')[0]).toBe(recipeFood)
    expect(calculateNutrition(recipeFood.nutritionPer100g, 200).caloriesKcal).toBe(300)
  })
})
