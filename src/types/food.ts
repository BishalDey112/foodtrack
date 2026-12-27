export const foodCategories = [
  'Bengali',
  'Assamese',
  'Northeast Indian',
  'North Indian',
  'South Indian',
  'East Indian',
  'West Indian',
  'Indian',
  'Rice and Grains',
  'Vegetables',
  'Fish and Seafood',
  'Meat and Poultry',
  'Dairy',
  'Fruits',
  'Snacks',
  'Sweets',
  'Beverages',
  'Nuts and Seeds',
  'Eggs',
  'Bakery',
  'Packaged Foods',
] as const

export type FoodCategory = (typeof foodCategories)[number]
export type FoodOrigin = 'catalog' | 'custom' | 'recipe'

export interface NutritionPer100g {
  caloriesKcal: number
  proteinG: number
  carbohydratesG: number
  fatG: number
}

export interface FoodServing {
  label: string
  grams: number
}

export interface FoodReference {
  name: string
  url: string
  note: string
}

export interface Food {
  id: string
  name: string
  bengaliName?: string
  alternativeNames: string[]
  category: FoodCategory
  preparationMethod: string
  nutritionPer100g: NutritionPer100g
  defaultServing: FoodServing
  nutritionReference: FoodReference
  isEstimate: boolean
  origin: FoodOrigin
  createdAt?: string
  updatedAt?: string
}

export interface CustomFood extends Food {
  origin: 'custom'
  createdAt: string
  updatedAt: string
}

export type NewCustomFood = Omit<Food, 'id' | 'nutritionReference' | 'isEstimate' | 'origin' | 'createdAt' | 'updatedAt'>
