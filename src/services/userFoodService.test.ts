import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DiaryStorage } from './diaryService'
import type { NewCustomFood } from '../types/food'
import { createSavedRecipe } from './recipeService'
import { getAvailableFoods, searchFoods } from './foodService'
import { createCustomFood, deleteCustomFood, deleteRecipe, loadCustomFoods, loadRecipes, saveRecipe, updateCustomFood } from './userFoodService'

function memoryStorage(): DiaryStorage & { values: Map<string, string> } {
  const values = new Map<string, string>()
  return { values, getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) }
}

const customInput: NewCustomFood = {
  name: 'Home cooked dal', bengaliName: 'বাড়ির ডাল', alternativeNames: ['ghar ka dal'], category: 'Bengali',
  preparationMethod: 'Simmered with spices.',
  nutritionPer100g: { caloriesKcal: 120, proteinG: 7, carbohydratesG: 18, fatG: 2 },
  defaultServing: { label: '150 g serving', grams: 150 },
}

describe('My Foods storage', () => {
  let storage: ReturnType<typeof memoryStorage>
  beforeEach(() => { storage = memoryStorage(); vi.stubGlobal('window', { localStorage: storage }) })
  afterEach(() => vi.unstubAllGlobals())

  it('creates a custom food with unique id and timestamps', () => {
    const food = createCustomFood(customInput)
    expect(food.id).toMatch(/^custom-/)
    expect(food.createdAt).toBeTruthy()
    expect(food.updatedAt).toBe(food.createdAt)
    expect(loadCustomFoods()).toEqual([food])
  })

  it('edits a custom food and preserves its original creation date', () => {
    const food = createCustomFood(customInput)
    const updated = updateCustomFood(food.id, { ...customInput, name: 'Updated dal', nutritionPer100g: { ...customInput.nutritionPer100g, caloriesKcal: 140 } })
    expect(updated.name).toBe('Updated dal')
    expect(updated.createdAt).toBe(food.createdAt)
    expect(updated.updatedAt).toBeTruthy()
    expect(updated.nutritionPer100g.caloriesKcal).toBe(140)
  })

  it('deletes a custom food', () => {
    const food = createCustomFood(customInput)
    expect(deleteCustomFood(food.id)).toEqual([])
    expect(loadCustomFoods()).toEqual([])
  })

  it.each([
    [{ ...customInput, name: ' ' }, 'Enter a food name.'],
    [{ ...customInput, defaultServing: { label: '0 g serving', grams: 0 } }, 'Serving size must be greater than zero grams.'],
    [{ ...customInput, nutritionPer100g: { ...customInput.nutritionPer100g, fatG: -1 } }, 'Nutrition values must be between zero and 10,000 per 100 g.'],
  ])('validates custom food data', (input, message) => {
    expect(() => createCustomFood(input as NewCustomFood)).toThrow(message as string)
  })

  it('loads legacy custom foods from Phase 3 and adds creation timestamps', () => {
    const legacy = { ...customInput, id: 'custom-legacy', nutritionReference: { name: 'User-entered estimate', url: '', note: 'Old value' }, isEstimate: true, origin: 'custom' }
    storage.values.set('foodtrack.customFoods.v1', JSON.stringify([legacy]))
    const loaded = loadCustomFoods()
    expect(loaded).toHaveLength(1)
    expect(loaded[0].createdAt).toBeTruthy()
    expect(loaded[0].updatedAt).toBeTruthy()
    expect(JSON.parse(storage.values.get('foodtrack.customFoods.v1') ?? '[]')[0].createdAt).toBeTruthy()
  })

  it('handles corrupted custom-food storage safely', () => {
    storage.values.set('foodtrack.customFoods.v1', '{broken')
    expect(loadCustomFoods()).toEqual([])
  })
})

describe('saved recipe storage and food search', () => {
  let storage: ReturnType<typeof memoryStorage>
  beforeEach(() => { storage = memoryStorage(); vi.stubGlobal('window', { localStorage: storage }) })
  afterEach(() => vi.unstubAllGlobals())

  it('saves and loads a recipe and makes it searchable with custom foods', () => {
    const customFood = createCustomFood(customInput)
    const recipe = createSavedRecipe({
      name: 'Dal rice bowl', bengaliName: 'ডাল ভাত', category: 'Bengali', preparationMethod: 'Serve together.',
      ingredients: [{ id: 'dal', foodId: customFood.id, foodName: customFood.name, quantityGrams: 150, nutritionPer100g: customFood.nutritionPer100g }],
      servingCount: 1,
    })
    const saved = saveRecipe(recipe)
    expect(loadRecipes()).toEqual([saved])
    const foods = getAvailableFoods(loadCustomFoods(), loadRecipes())
    expect(searchFoods(foods, 'dal rice bowl').map((food) => food.origin)).toContain('recipe')
    expect(searchFoods(foods, 'ghar ka dal').map((food) => food.origin)).toContain('custom')
  })

  it('deletes a saved recipe', () => {
    const recipe = createSavedRecipe({
      name: 'Simple rice', category: 'Rice and Grains', preparationMethod: '',
      ingredients: [{ id: 'rice', foodId: 'rice', foodName: 'Rice', quantityGrams: 100, nutritionPer100g: { caloriesKcal: 130, proteinG: 2.7, carbohydratesG: 28, fatG: 0.3 } }],
      servingCount: 1,
    })
    saveRecipe(recipe)
    expect(deleteRecipe(recipe.id)).toEqual([])
    expect(loadRecipes()).toEqual([])
  })

  it('updates an existing saved recipe without changing its id or creation date', () => {
    const original = createSavedRecipe({
      name: 'Simple rice', category: 'Rice and Grains', preparationMethod: '',
      ingredients: [{ id: 'rice', foodId: 'rice', foodName: 'Rice', quantityGrams: 100, nutritionPer100g: { caloriesKcal: 130, proteinG: 2.7, carbohydratesG: 28, fatG: 0.3 } }],
      servingCount: 1,
    })
    const saved = saveRecipe(original)
    const updated = saveRecipe({ ...saved, name: 'Updated rice recipe' })
    expect(updated.id).toBe(original.id)
    expect(updated.createdAt).toBe(original.createdAt)
    expect(updated.name).toBe('Updated rice recipe')
    expect(loadRecipes()).toEqual([updated])
  })

  it('ignores corrupted recipe storage', () => {
    storage.values.set('foodtrack.recipes.v1', '[broken')
    expect(loadRecipes()).toEqual([])
  })
})
