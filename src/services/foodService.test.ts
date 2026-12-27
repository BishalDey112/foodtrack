import { afterEach, describe, expect, it, vi } from 'vitest'
import { foodCatalog } from '../data/foods'
import { searchFoods } from './foodService'
import { createCustomFood, loadCustomFoods } from './userFoodService'
import { calculateNutrition, parseQuantityGrams } from './nutritionCalculator'
import { addFoodToDiary, getDiaryEntries } from './diaryService'

const sampleNutrition = { caloriesKcal: 130, proteinG: 2.5, carbohydratesG: 28, fatG: 0.3 }

describe('nutrition calculator', () => {
  it('returns the per-100 g values for 100 g', () => {
    expect(calculateNutrition(sampleNutrition, 100)).toEqual({ caloriesKcal: 130, proteinG: 2.5, carbohydratesG: 28, fatG: 0.3 })
  })

  it('scales every nutrient to 200 g', () => {
    expect(calculateNutrition(sampleNutrition, 200)).toEqual({ caloriesKcal: 260, proteinG: 5, carbohydratesG: 56, fatG: 0.6 })
  })

  it('scales every nutrient to 50 g', () => {
    expect(calculateNutrition(sampleNutrition, 50)).toEqual({ caloriesKcal: 65, proteinG: 1.25, carbohydratesG: 14, fatG: 0.15 })
  })

  it('supports decimal gram quantities', () => {
    const result = calculateNutrition(sampleNutrition, 75.5)
    expect(result.caloriesKcal).toBeCloseTo(98.15)
    expect(result.proteinG).toBeCloseTo(1.8875)
    expect(result.carbohydratesG).toBeCloseTo(21.14)
    expect(result.fatG).toBeCloseTo(0.2265)
  })

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('rejects invalid calculator quantity %s', (quantity) => {
    expect(() => calculateNutrition(sampleNutrition, quantity)).toThrow('Quantity must be a positive number of grams.')
  })

  it.each([
    ['', 'Enter a quantity in grams.'],
    ['0', 'Quantity must be greater than 0 g.'],
    ['-5', 'Quantity must be greater than 0 g.'],
    ['a handful', 'Enter a valid number of grams.'],
  ])('gives a helpful validation message for "%s"', (input, error) => {
    expect(parseQuantityGrams(input)).toEqual({ value: null, error })
  })

  it('parses a positive decimal quantity', () => {
    expect(parseQuantityGrams('12.5')).toEqual({ value: 12.5, error: null })
  })
})

describe('food catalog and search', () => {
  it('includes all requested foods with estimated per-100 g nutrition', () => {
    expect(foodCatalog).toHaveLength(185)
    expect(foodCatalog.every((food) => food.isEstimate && food.nutritionPer100g.caloriesKcal >= 0)).toBe(true)
  })

  it('keeps stable IDs unique across the expanded catalog', () => {
    expect(new Set(foodCatalog.map((food) => food.id)).size).toBe(foodCatalog.length)
    expect(new Set(foodCatalog.map((food) => food.name.trim().toLocaleLowerCase())).size).toBe(foodCatalog.length)
    expect(foodCatalog.every((food) => food.name.trim() && food.preparationMethod && food.defaultServing.grams > 0
      && Object.values(food.nutritionPer100g).every((value) => Number.isFinite(value) && value >= 0)
      && food.nutritionReference.name && food.nutritionReference.url && food.nutritionReference.note)).toBe(true)
  })

  it('matches English names without case sensitivity', () => {
    expect(searchFoods(foodCatalog, 'RICE').map((food) => food.id)).toContain('bhaat')
  })

  it('matches Bengali names and alternative names', () => {
    expect(searchFoods(foodCatalog, 'ভাত').map((food) => food.id)).toContain('bhaat')
    expect(searchFoods(foodCatalog, 'machher jhol').map((food) => food.id)).toContain('macher-jhol')
  })

  it('filters search results by category', () => {
    expect(searchFoods(foodCatalog, '', 'Fruits').map((food) => food.id)).toEqual(['banana', 'apple', 'orange', 'mango-raw', 'guava-raw', 'papaya-raw', 'jackfruit-raw', 'pineapple-raw', 'dates-dry'])
    expect(searchFoods(foodCatalog, 'rice', 'Bengali').map((food) => food.id)).toContain('bhaat')
    expect(searchFoods(foodCatalog, 'মাছৰ টেঙা', 'Assamese').map((food) => food.id)).toContain('masor-tenga')
    expect(searchFoods(foodCatalog, 'খাৰ', 'Assamese').map((food) => food.id)).toContain('assam-khar')
    expect(searchFoods(foodCatalog, 'ফুচকা', 'Bengali').map((food) => food.id)).toContain('puchka')
    expect(searchFoods(foodCatalog, 'masala dosa', 'South Indian').map((food) => food.id)).toContain('masala-dosa')
  })

  it('returns an empty array when there are no matches', () => {
    expect(searchFoods(foodCatalog, 'not a real food')).toEqual([])
  })
})

describe('custom food storage', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('saves validated custom foods in browser storage and loads them again', () => {
    const values = new Map<string, string>()
    vi.stubGlobal('window', { localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    } })

    const food = createCustomFood({
      name: 'Test dal', bengaliName: 'ডাল', alternativeNames: ['lentil test'], category: 'Bengali',
      preparationMethod: 'Boiled',
      nutritionPer100g: { caloriesKcal: 112, proteinG: 7.5, carbohydratesG: 18, fatG: 1 },
      defaultServing: { label: '150 g serving', grams: 150 },
    })

    expect(food.origin).toBe('custom')
    expect(loadCustomFoods()).toEqual([food])
    expect(searchFoods(loadCustomFoods(), 'lentil test')).toEqual([food])
    expect(calculateNutrition(food.nutritionPer100g, 200)).toEqual({ caloriesKcal: 224, proteinG: 15, carbohydratesG: 36, fatG: 2 })
  })

  it('rejects invalid custom nutrition values', () => {
    expect(() => createCustomFood({
      name: 'Invalid', alternativeNames: [], category: 'Bengali', preparationMethod: 'Test',
      nutritionPer100g: { caloriesKcal: -1, proteinG: 0, carbohydratesG: 0, fatG: 0 },
      defaultServing: { label: '100 g serving', grams: 100 },
    })).toThrow('Nutrition values must be between zero and 10,000 per 100 g.')
  })
})

describe('search and food selection flow', () => {
  it('finds a food by alias and calculates nutrition for the selected result', () => {
    const result = searchFoods(foodCatalog, 'machher jhol', 'Bengali')[0]
    expect(result?.id).toBe('macher-jhol')
    expect(calculateNutrition(result!.nutritionPer100g, 200)).toEqual({ caloriesKcal: 210, proteinG: 20, carbohydratesG: 10, fatG: 10 })
  })

  it('adds a searched food selection to the chosen meal with calculated nutrients', () => {
    const values = new Map<string, string>()
    vi.stubGlobal('window', { localStorage: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) } })
    const selected = searchFoods(foodCatalog, 'machher jhol')[0]
    addFoodToDiary(selected, 'Lunch', 200, '2026-12-23')
    expect(getDiaryEntries('2026-12-23')).toMatchObject([{ foodId: selected.id, meal: 'Lunch', quantityGrams: 200, nutrition: { caloriesKcal: 210, proteinG: 20 } }])
  })
})
