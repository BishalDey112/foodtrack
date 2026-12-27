import type { Food } from '../types/food'
import { mealTypes, type DailyNutritionSummary, type FoodDiaryEntry, type MealType } from '../types/diary'
import { calculateNutrition, type CalculatedNutrition } from './nutritionCalculator'
import { getLocalDateKey, isLocalDateKey, shiftLocalDate } from './dateService'
import { scopedStorage } from './sync/storageScope'

export { getLocalDateKey, isLocalDateKey, shiftLocalDate } from './dateService'

const diaryStorageKey = 'foodtrack.diary.v1'
type DiaryStore = Record<string, FoodDiaryEntry[]>
export type DiaryHistoryPeriod = 'Today' | 'Last 7 days' | 'Last 30 days' | 'All time'
export type DiaryMealFilter = MealType | 'All meals'
export interface DiaryStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

function browserStorage(): DiaryStorage {
  try {
    return scopedStorage(window.localStorage)
  } catch {
    return {
      getItem: () => null,
      setItem: () => { throw new Error('Browser storage is unavailable.') },
    }
  }
}

function isNutrition(value: unknown): value is CalculatedNutrition {
  if (!value || typeof value !== 'object') return false
  const nutrition = value as Partial<CalculatedNutrition>
  return [nutrition.caloriesKcal, nutrition.proteinG, nutrition.carbohydratesG, nutrition.fatG]
    .every((amount) => typeof amount === 'number' && Number.isFinite(amount) && amount >= 0)
}

function isMealType(value: unknown): value is MealType {
  return typeof value === 'string' && (mealTypes as readonly string[]).includes(value)
}

function validateEntry(value: unknown, date: string): value is FoodDiaryEntry {
  if (!value || typeof value !== 'object') return false
  const entry = value as Partial<FoodDiaryEntry>
  const quantity = entry.quantityGrams
  if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity <= 0) return false
  const per100g = entry.nutritionPer100g
  const nutrition = entry.nutrition
  const per100gIsValid = isNutrition(per100g)
  const nutritionIsValid = isNutrition(nutrition)
  if (!per100gIsValid || !nutritionIsValid) return false
  const expected = calculateNutrition(per100g, quantity)
  const matchesSnapshot = (Object.keys(expected) as (keyof CalculatedNutrition)[])
    .every((key) => Math.abs(expected[key] - nutrition[key]) < 1e-8)

  return entry.date === date
    && typeof entry.id === 'string' && entry.id.length > 0
    && typeof entry.foodId === 'string' && entry.foodId.length > 0
    && typeof entry.foodName === 'string' && entry.foodName.length > 0
    && (entry.bengaliName === undefined || typeof entry.bengaliName === 'string')
    && isMealType(entry.meal)
    && entry.quantityGrams === quantity && per100gIsValid && nutritionIsValid && matchesSnapshot
    && typeof entry.createdAt === 'string'
    && (entry.updatedAt === undefined || typeof entry.updatedAt === 'string')
}

function readStore(storage: DiaryStorage): DiaryStore {
  try {
    const stored = storage.getItem(diaryStorageKey)
    if (!stored) return {}
    const parsed: unknown = JSON.parse(stored)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}

    const store: DiaryStore = {}
    for (const [date, value] of Object.entries(parsed)) {
      if (!isLocalDateKey(date) || !Array.isArray(value)) continue
      store[date] = value.filter((entry): entry is FoodDiaryEntry => validateEntry(entry, date))
    }
    return store
  } catch {
    // Missing or malformed local data should not stop the diary from opening.
    return {}
  }
}

function writeStore(storage: DiaryStorage, store: DiaryStore): void {
  try {
    storage.setItem(diaryStorageKey, JSON.stringify(store))
  } catch {
    throw new Error('Diary changes could not be saved in this browser. Check available storage and try again.')
  }
}

function validateDate(date: string): void {
  if (!isLocalDateKey(date)) throw new Error('Choose a valid diary date.')
}

export function getDiaryEntries(date: string, storage: DiaryStorage = browserStorage()): FoodDiaryEntry[] {
  validateDate(date)
  return readStore(storage)[date] ?? []
}

export function getAllDiaryEntries(storage: DiaryStorage = browserStorage()): FoodDiaryEntry[] {
  return Object.values(readStore(storage)).flat().sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
}

export function replaceAllDiaryEntries(entries: readonly FoodDiaryEntry[], storage: DiaryStorage = browserStorage()): FoodDiaryEntry[] {
  const store: DiaryStore = {}
  const seen = new Set<string>()
  for (const entry of entries) {
    if (!validateEntry(entry, entry.date) || seen.has(entry.id)) throw new Error('Cloud diary data contains an invalid or duplicate entry.')
    seen.add(entry.id)
    store[entry.date] = [...(store[entry.date] ?? []), entry]
  }
  writeStore(storage, store)
  return Object.values(store).flat().sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
}

export function filterDiaryHistory(
  entries: readonly FoodDiaryEntry[],
  period: DiaryHistoryPeriod = 'All time',
  meal: DiaryMealFilter = 'All meals',
  anchorDate = getLocalDateKey(new Date()),
): FoodDiaryEntry[] {
  validateDate(anchorDate)
  const startDate = period === 'Today' ? anchorDate
    : period === 'Last 7 days' ? shiftLocalDate(anchorDate, -6)
      : period === 'Last 30 days' ? shiftLocalDate(anchorDate, -29) : undefined
  return entries.filter((entry) => (meal === 'All meals' || entry.meal === meal)
    && (!startDate || entry.date >= startDate)
    && (period === 'All time' || entry.date <= anchorDate))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
}

export function addFoodToDiary(
  food: Food,
  meal: MealType,
  quantityGrams: number,
  date: string,
  storage: DiaryStorage = browserStorage(),
): FoodDiaryEntry {
  validateDate(date)
  if (!isMealType(meal)) throw new Error('Choose a meal before adding this food.')
  if (!Number.isFinite(quantityGrams) || quantityGrams <= 0) throw new Error('Enter a positive quantity in grams.')

  const entry: FoodDiaryEntry = {
    id: `entry-${globalThis.crypto.randomUUID()}`,
    date,
    foodId: food.id,
    foodName: food.name,
    ...(food.bengaliName ? { bengaliName: food.bengaliName } : {}),
    meal,
    quantityGrams,
    nutritionPer100g: { ...food.nutritionPer100g },
    nutrition: calculateNutrition(food.nutritionPer100g, quantityGrams),
    createdAt: new Date().toISOString(),
  }

  const store = readStore(storage)
  store[date] = [...(store[date] ?? []), entry]
  writeStore(storage, store)
  return entry
}

export function removeDiaryEntry(date: string, entryId: string, storage: DiaryStorage = browserStorage()): FoodDiaryEntry[] {
  validateDate(date)
  const store = readStore(storage)
  store[date] = (store[date] ?? []).filter((entry) => entry.id !== entryId)
  writeStore(storage, store)
  return store[date]
}

export function updateDiaryEntryQuantity(
  date: string,
  entryId: string,
  quantityGrams: number,
  storage: DiaryStorage = browserStorage(),
): FoodDiaryEntry[] {
  validateDate(date)
  if (!Number.isFinite(quantityGrams) || quantityGrams <= 0) throw new Error('Enter a positive quantity in grams.')
  const store = readStore(storage)
  store[date] = (store[date] ?? []).map((entry) => entry.id === entryId
    ? { ...entry, quantityGrams, updatedAt: new Date().toISOString(), nutrition: calculateNutrition(entry.nutritionPer100g, quantityGrams) }
    : entry)
  writeStore(storage, store)
  return store[date]
}

export function summarizeDiary(entries: readonly FoodDiaryEntry[]): DailyNutritionSummary {
  const summary: DailyNutritionSummary = {
    caloriesKcal: 0,
    proteinG: 0,
    carbohydratesG: 0,
    fatG: 0,
    foodCount: entries.length,
    mealCalories: { Breakfast: 0, Lunch: 0, Snacks: 0, Dinner: 0 },
  }
  for (const entry of entries) {
    summary.caloriesKcal += entry.nutrition.caloriesKcal
    summary.proteinG += entry.nutrition.proteinG
    summary.carbohydratesG += entry.nutrition.carbohydratesG
    summary.fatG += entry.nutrition.fatG
    summary.mealCalories[entry.meal] += entry.nutrition.caloriesKcal
  }
  return summary
}
