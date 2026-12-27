import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { foodCatalog } from '../data/foods'
import type { DiaryStorage } from './diaryService'
import {
  addFoodToDiary,
  filterDiaryHistory,
  getAllDiaryEntries,
  getDiaryEntries,
  getLocalDateKey,
  removeDiaryEntry,
  shiftLocalDate,
  summarizeDiary,
  updateDiaryEntryQuantity,
} from './diaryService'
import type { MealType } from '../types/diary'

const todayKey = '2026-12-23'

function memoryStorage(initial?: string): DiaryStorage & { value: string | null } {
  return {
    value: initial ?? null,
    getItem() { return this.value },
    setItem(_key, value) { this.value = value },
  }
}

describe('daily food diary storage', () => {
  let storage: ReturnType<typeof memoryStorage>

  beforeEach(() => {
    storage = memoryStorage()
    vi.stubGlobal('window', { localStorage: storage })
  })
  afterEach(() => vi.unstubAllGlobals())

  it.each<MealType>(['Breakfast', 'Lunch', 'Snacks', 'Dinner'])('adds food to %s and persists its calculated nutrition', (meal) => {
    const entry = addFoodToDiary(foodCatalog[0], meal, 200, todayKey)
    expect(entry.meal).toBe(meal)
    expect(entry.quantityGrams).toBe(200)
    expect(entry.nutrition.caloriesKcal).toBe(260)
    expect(getDiaryEntries(todayKey)).toEqual([entry])
  })

  it('calculates daily nutrition totals from the saved entries', () => {
    addFoodToDiary(foodCatalog[0], 'Breakfast', 100, todayKey)
    addFoodToDiary(foodCatalog[1], 'Lunch', 200, todayKey)
    expect(summarizeDiary(getDiaryEntries(todayKey))).toEqual({
      caloriesKcal: 340,
      proteinG: 22.7,
      carbohydratesG: 38.2,
      fatG: 10.3,
      foodCount: 2,
      mealCalories: { Breakfast: 130, Lunch: 210, Snacks: 0, Dinner: 0 },
    })
  })

  it('calculates calories for each meal', () => {
    addFoodToDiary(foodCatalog[0], 'Breakfast', 100, todayKey)
    addFoodToDiary(foodCatalog[0], 'Breakfast', 50, todayKey)
    addFoodToDiary(foodCatalog[1], 'Dinner', 100, todayKey)
    expect(summarizeDiary(getDiaryEntries(todayKey)).mealCalories).toEqual({ Breakfast: 195, Lunch: 0, Snacks: 0, Dinner: 105 })
  })

  it('removes an entry and updates saved totals', () => {
    const first = addFoodToDiary(foodCatalog[0], 'Breakfast', 100, todayKey)
    addFoodToDiary(foodCatalog[1], 'Lunch', 100, todayKey)
    const remaining = removeDiaryEntry(todayKey, first.id)
    expect(remaining).toHaveLength(1)
    expect(summarizeDiary(getDiaryEntries(todayKey)).caloriesKcal).toBe(105)
  })

  it('updates quantity and recalculates the saved nutrients', () => {
    const entry = addFoodToDiary(foodCatalog[0], 'Snacks', 100, todayKey)
    const updated = updateDiaryEntryQuantity(todayKey, entry.id, 250)[0]
    expect(updated.quantityGrams).toBe(250)
    expect(updated.nutrition).toEqual({ caloriesKcal: 325, proteinG: 6.75, carbohydratesG: 70.5, fatG: 0.75 })
  })

  it('keeps each date separate', () => {
    addFoodToDiary(foodCatalog[0], 'Breakfast', 100, todayKey)
    addFoodToDiary(foodCatalog[1], 'Dinner', 100, '2026-12-22')
    expect(getDiaryEntries(todayKey)).toHaveLength(1)
    expect(getDiaryEntries('2026-12-22')).toHaveLength(1)
    expect(getDiaryEntries('2026-12-21')).toEqual([])
  })

  it('lists saved entries and filters food history by period and meal', () => {
    const breakfast = addFoodToDiary(foodCatalog[0], 'Breakfast', 100, todayKey)
    addFoodToDiary(foodCatalog[1], 'Lunch', 100, todayKey)
    const earlier = addFoodToDiary(foodCatalog[0], 'Breakfast', 100, '2026-12-18')
    addFoodToDiary(foodCatalog[0], 'Dinner', 100, '2026-11-01')
    expect(getAllDiaryEntries().map((entry) => entry.id)).toHaveLength(4)
    expect(filterDiaryHistory(getAllDiaryEntries(), 'Today', 'Breakfast', todayKey)).toEqual([breakfast])
    expect(filterDiaryHistory(getAllDiaryEntries(), 'Last 7 days', 'All meals', todayKey)).toContainEqual(earlier)
    expect(filterDiaryHistory(getAllDiaryEntries(), 'Last 7 days', 'All meals', todayKey)).toHaveLength(3)
    expect(filterDiaryHistory(getAllDiaryEntries(), 'Last 30 days', 'All meals', todayKey)).toHaveLength(3)
    expect(filterDiaryHistory(getAllDiaryEntries(), 'All time', 'All meals', todayKey)).toHaveLength(4)
  })

  it('persists entries across service reloads', () => {
    const entry = addFoodToDiary(foodCatalog[0], 'Lunch', 125, todayKey)
    const reloadedStorage = memoryStorage(storage.value ?? undefined)
    vi.stubGlobal('window', { localStorage: reloadedStorage })
    expect(getDiaryEntries(todayKey)).toEqual([entry])
  })

  it('recovers safely from malformed JSON and invalid stored entries', () => {
    storage.value = '{not-json'
    expect(getDiaryEntries(todayKey)).toEqual([])
    storage.value = JSON.stringify({
      [todayKey]: [{ id: 'bad', meal: 'Brunch', quantityGrams: -4 }],
      'not-a-date': [],
    })
    expect(getDiaryEntries(todayKey)).toEqual([])
  })

  it('handles browsers where local storage is unavailable', () => {
    vi.stubGlobal('window', Object.defineProperty({}, 'localStorage', { get() { throw new Error('blocked') } }))
    expect(getDiaryEntries(todayKey)).toEqual([])
    expect(() => addFoodToDiary(foodCatalog[0], 'Breakfast', 100, todayKey)).toThrow('Diary changes could not be saved in this browser.')
  })

  it('builds local date keys and moves between calendar dates without UTC conversion', () => {
    expect(getLocalDateKey(new Date(2026, 11, 23, 23, 45))).toBe(todayKey)
    expect(shiftLocalDate(todayKey, -1)).toBe('2026-12-22')
    expect(shiftLocalDate('2027-01-01', -1)).toBe('2026-12-31')
  })

  it('rejects zero and negative diary quantities', () => {
    expect(() => addFoodToDiary(foodCatalog[0], 'Breakfast', 0, todayKey)).toThrow('Enter a positive quantity in grams.')
    const entry = addFoodToDiary(foodCatalog[0], 'Breakfast', 100, todayKey)
    expect(() => updateDiaryEntryQuantity(todayKey, entry.id, -10)).toThrow('Enter a positive quantity in grams.')
  })
})
