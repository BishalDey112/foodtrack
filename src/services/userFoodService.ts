import { foodCategories, type CustomFood, type Food, type NewCustomFood } from '../types/food'
import type { SavedRecipe } from '../types/recipe'
import { calculateRecipe } from './recipeService'
import { scopedStorage } from './sync/storageScope'

const customFoodsKey = 'foodtrack.customFoods.v1'
const recipesKey = 'foodtrack.recipes.v1'
const validCategories = new Set<string>(foodCategories)

export interface UserDataStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

function browserStorage(): UserDataStorage {
  try {
    return scopedStorage(window.localStorage)
  } catch {
    return { getItem: () => null, setItem: () => { throw new Error('Browser storage is unavailable.') } }
  }
}

function isNutrition(value: unknown): value is Food['nutritionPer100g'] {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<Food['nutritionPer100g']>
  return [item.caloriesKcal, item.proteinG, item.carbohydratesG, item.fatG]
    .every((amount) => typeof amount === 'number' && Number.isFinite(amount) && amount >= 0)
}

function isFood(value: unknown): value is CustomFood {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<Food>
  const serving = item.defaultServing
  const reference = item.nutritionReference
  return typeof item.id === 'string' && item.id.startsWith('custom-')
    && typeof item.name === 'string' && item.name.trim().length > 0
    && (item.bengaliName === undefined || typeof item.bengaliName === 'string')
    && Array.isArray(item.alternativeNames) && item.alternativeNames.every((name) => typeof name === 'string')
    && typeof item.category === 'string' && validCategories.has(item.category)
    && typeof item.preparationMethod === 'string' && isNutrition(item.nutritionPer100g)
    && typeof serving === 'object' && serving !== null && typeof serving.label === 'string' && Number.isFinite(serving.grams) && serving.grams > 0
    && typeof reference === 'object' && reference !== null && typeof reference.name === 'string' && typeof reference.url === 'string' && typeof reference.note === 'string'
    && item.isEstimate === true && item.origin === 'custom'
    && typeof item.createdAt === 'string' && Number.isFinite(Date.parse(item.createdAt))
    && typeof item.updatedAt === 'string' && Number.isFinite(Date.parse(item.updatedAt))
}

function isSavedRecipe(value: unknown): value is SavedRecipe {
  if (!value || typeof value !== 'object') return false
  const recipe = value as Partial<SavedRecipe>
  if (typeof recipe.id !== 'string' || !recipe.id.startsWith('recipe-')
    || typeof recipe.name !== 'string' || !recipe.name.trim()
    || typeof recipe.category !== 'string' || !validCategories.has(recipe.category)
    || typeof recipe.preparationMethod !== 'string'
    || !Array.isArray(recipe.ingredients) || recipe.ingredients.length === 0
    || typeof recipe.createdAt !== 'string' || !Number.isFinite(Date.parse(recipe.createdAt))
    || typeof recipe.updatedAt !== 'string' || !Number.isFinite(Date.parse(recipe.updatedAt))) return false

  try {
    const calculation = calculateRecipe(recipe as SavedRecipe)
    return JSON.stringify(calculation) === JSON.stringify(recipe.calculation)
  } catch {
    return false
  }
}

function readArray(storage: UserDataStorage, key: string): unknown[] {
  try {
    const stored = storage.getItem(key)
    if (!stored) return []
    const parsed: unknown = JSON.parse(stored)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeArray(storage: UserDataStorage, key: string, value: unknown[]): void {
  try {
    storage.setItem(key, JSON.stringify(value))
  } catch {
    throw new Error('Your changes could not be saved in this browser. Check available storage and try again.')
  }
}

function newUniqueId(prefix: 'custom' | 'recipe', usedIds: ReadonlySet<string>): string {
  let id = ''
  do { id = `${prefix}-${globalThis.crypto.randomUUID()}` } while (usedIds.has(id))
  return id
}

export function loadCustomFoods(storage: UserDataStorage = browserStorage()): CustomFood[] {
  const seen = new Set<string>()
  let migrated = false
  const foods = readArray(storage, customFoodsKey).flatMap((value) => {
    if (!value || typeof value !== 'object') return []
    const item = value as Partial<Food>
    const timestamp = new Date().toISOString()
    const candidate = {
      ...item,
      createdAt: item.createdAt ?? timestamp,
      updatedAt: item.updatedAt ?? item.createdAt ?? timestamp,
    }
    if (!item.createdAt || !item.updatedAt) migrated = true
    if (!isFood(candidate) || seen.has(candidate.id)) return []
    seen.add(candidate.id)
    return [candidate]
  })
  if (migrated) {
    try { writeArray(storage, customFoodsKey, foods) } catch { /* Keep migrated legacy values usable for this session. */ }
  }
  return foods
}

function cleanCustomFood(input: NewCustomFood): NewCustomFood {
  if (!input.name.trim()) throw new Error('Enter a food name.')
  if (!validCategories.has(input.category)) throw new Error('Choose a valid food category.')
  if (!input.defaultServing.label.trim() || !Number.isFinite(input.defaultServing.grams) || input.defaultServing.grams <= 0) throw new Error('Serving size must be greater than zero grams.')
  if (!isNutrition(input.nutritionPer100g) || Object.values(input.nutritionPer100g).some((value) => value > 10000)) throw new Error('Nutrition values must be between zero and 10,000 per 100 g.')
  return {
    ...input,
    name: input.name.trim(),
    bengaliName: input.bengaliName?.trim() || undefined,
    alternativeNames: input.alternativeNames.map((name) => name.trim()).filter(Boolean),
    preparationMethod: input.preparationMethod.trim(),
    defaultServing: { label: input.defaultServing.label.trim(), grams: input.defaultServing.grams },
  }
}

export function createCustomFood(input: NewCustomFood, storage: UserDataStorage = browserStorage()): CustomFood {
  const existing = loadCustomFoods(storage)
  const now = new Date().toISOString()
  const food: CustomFood = {
    ...cleanCustomFood(input),
    id: newUniqueId('custom', new Set(existing.map((item) => item.id))),
    nutritionReference: { name: 'User-entered estimate', url: '', note: 'Nutrition values were entered by the user and have not been independently verified.' },
    isEstimate: true,
    origin: 'custom',
    createdAt: now,
    updatedAt: now,
  }
  writeArray(storage, customFoodsKey, [...existing, food])
  return food
}

export function updateCustomFood(id: string, input: NewCustomFood, storage: UserDataStorage = browserStorage()): CustomFood {
  const existing = loadCustomFoods(storage)
  const current = existing.find((food) => food.id === id)
  if (!current) throw new Error('This custom food could not be found. It may have been deleted.')
  const updated: CustomFood = { ...current, ...cleanCustomFood(input), createdAt: current.createdAt, updatedAt: new Date().toISOString() }
  writeArray(storage, customFoodsKey, existing.map((food) => food.id === id ? updated : food))
  return updated
}

export function deleteCustomFood(id: string, storage: UserDataStorage = browserStorage()): CustomFood[] {
  const remaining = loadCustomFoods(storage).filter((food) => food.id !== id)
  writeArray(storage, customFoodsKey, remaining)
  return remaining
}

export function replaceCustomFoods(foods: readonly CustomFood[], storage: UserDataStorage = browserStorage()): CustomFood[] {
  const ids = new Set<string>()
  for (const food of foods) {
    if (!isFood(food) || ids.has(food.id)) throw new Error('Cloud custom food data contains an invalid or duplicate item.')
    ids.add(food.id)
  }
  writeArray(storage, customFoodsKey, [...foods])
  return [...foods]
}

export function loadRecipes(storage: UserDataStorage = browserStorage()): SavedRecipe[] {
  const seen = new Set<string>()
  return readArray(storage, recipesKey).filter((value): value is SavedRecipe => {
    if (!isSavedRecipe(value) || seen.has(value.id)) return false
    seen.add(value.id)
    return true
  })
}

export function saveRecipe(recipe: SavedRecipe, storage: UserDataStorage = browserStorage()): SavedRecipe {
  if (!isSavedRecipe(recipe)) throw new Error('This recipe is incomplete or has invalid nutrition data.')
  const existing = loadRecipes(storage)
  const previous = existing.find((item) => item.id === recipe.id)
  const saved = { ...recipe, createdAt: previous?.createdAt ?? recipe.createdAt, updatedAt: new Date().toISOString() }
  const next = previous ? existing.map((item) => item.id === saved.id ? saved : item) : [...existing, saved]
  writeArray(storage, recipesKey, next)
  return saved
}

export function deleteRecipe(id: string, storage: UserDataStorage = browserStorage()): SavedRecipe[] {
  const remaining = loadRecipes(storage).filter((recipe) => recipe.id !== id)
  writeArray(storage, recipesKey, remaining)
  return remaining
}

export function replaceRecipes(recipes: readonly SavedRecipe[], storage: UserDataStorage = browserStorage()): SavedRecipe[] {
  const ids = new Set<string>()
  for (const recipe of recipes) {
    if (!isSavedRecipe(recipe) || ids.has(recipe.id)) throw new Error('Cloud recipe data contains an invalid or duplicate item.')
    ids.add(recipe.id)
  }
  writeArray(storage, recipesKey, [...recipes])
  return [...recipes]
}
