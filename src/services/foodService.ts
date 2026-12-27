import { foodCatalog } from '../data/foods'
import type { SavedRecipe } from '../types/recipe'
import type { Food, FoodCategory } from '../types/food'

export function searchFoods<T extends Food>(foods: readonly T[], query: string, category: FoodCategory | 'All' = 'All'): T[] {
  const normalizedQuery = query.trim().toLocaleLowerCase()
  return foods.filter((item) => {
    if (category !== 'All' && item.category !== category) return false
    if (!normalizedQuery) return true
    return [item.name, item.bengaliName ?? '', ...item.alternativeNames]
      .some((value) => value.toLocaleLowerCase().includes(normalizedQuery))
  })
}

export function recipeToFood(recipe: SavedRecipe): Food {
  const { calculation } = recipe
  const weightNote = calculation.usedEstimatedFinishedWeight
    ? ' The cooked weight was not entered, so ingredient weight is used as an estimate.'
    : ' Nutrition per 100 g uses the final cooked weight entered for this recipe.'
  return {
    id: recipe.id,
    name: recipe.name,
    bengaliName: recipe.bengaliName,
    alternativeNames: [],
    category: recipe.category,
    preparationMethod: recipe.preparationMethod || `Saved recipe with ${recipe.ingredients.length} ingredients.`,
    nutritionPer100g: calculation.nutritionPer100g,
    defaultServing: { label: `1 serving (${formatServing(calculation.servingWeightGrams)} g)`, grams: calculation.servingWeightGrams },
    nutritionReference: {
      name: 'Calculated from saved recipe ingredients',
      url: '',
      note: `Ingredient values are estimates.${weightNote}`,
    },
    isEstimate: true,
    origin: 'recipe',
    createdAt: recipe.createdAt,
    updatedAt: recipe.updatedAt,
  }
}

export function getAvailableFoods(customFoods: readonly Food[], recipes: readonly SavedRecipe[] = []): Food[] {
  return [...recipes.map(recipeToFood), ...customFoods, ...foodCatalog]
}

function formatServing(grams: number): string {
  return new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format(grams)
}
