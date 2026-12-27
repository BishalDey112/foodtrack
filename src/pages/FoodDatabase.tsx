import { useEffect, useMemo, useState } from 'react'
import AddCustomFood from '../components/food/AddCustomFood'
import FoodCard from '../components/food/FoodCard'
import FoodFilters, { type FoodFilter } from '../components/food/FoodFilters'
import FoodSearch from '../components/food/FoodSearch'
import FoodCalculator from '../components/food/FoodCalculator'
import { getAvailableFoods, searchFoods } from '../services/foodService'
import { loadCustomFoods, loadRecipes } from '../services/userFoodService'
import type { CustomFood, Food } from '../types/food'
import type { MealType } from '../types/diary'
import { useCloudRefreshVersion, useCloudSync } from '../components/CloudSyncGate'
import { customFoodToCloud } from '../services/sync/mappers'

export default function FoodDatabase({ onAddToDiary, title = 'Food database' }: { onAddToDiary: (food: Food, meal: MealType, quantityGrams: number, date: string) => Promise<void>; title?: 'Add food' | 'Food database' }) {
  const [query, setQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<FoodFilter>('All')
  const [customFoods, setCustomFoods] = useState<CustomFood[]>(loadCustomFoods)
  const refreshVersion = useCloudRefreshVersion()
  const cloudSync = useCloudSync()
  const [isAddingFood, setIsAddingFood] = useState(false)
  const [selectedFood, setSelectedFood] = useState<Food | null>(null)
  const recipes = useMemo(() => loadRecipes(), [customFoods, refreshVersion])
  const foods = useMemo(() => getAvailableFoods(customFoods, recipes), [customFoods, recipes])
  const results = useMemo(() => searchFoods(foods, query, selectedCategory), [foods, query, selectedCategory])
  const counts = useMemo(() => {
    const result = new Map<string, number>([['All', foods.length]])
    for (const food of foods) result.set(food.category, (result.get(food.category) ?? 0) + 1)
    return result
  }, [foods])
  useEffect(() => { setCustomFoods(loadCustomFoods()) }, [refreshVersion])

  return (
    <>
      <section className="page-heading food-page-heading">
        <div>
          <p className="eyebrow">{title === 'Add food' ? 'LOG FOOD TO YOUR DIARY' : 'YOUR FOOD LIBRARY'}</p>
          <h1 className="mt-2 text-[32px] font-semibold leading-tight tracking-[-0.055em] text-ink sm:text-[38px]">{title}</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted">{title === 'Add food' ? 'Search your foods, calculate a portion, and add it to a meal. You can keep logging more foods from this screen.' : 'Browse everyday ingredients and regional favourites. Nutrition is an estimate per 100 g; home recipes can vary.'}</p>
        </div>
        <button type="button" className="button-primary add-custom-button" onClick={() => setIsAddingFood(true)}><span aria-hidden="true">+</span>Add custom food</button>
      </section>

      <section className="food-library panel" aria-label="Search and browse food catalog">
        <div className="food-toolbar">
          <FoodSearch value={query} onChange={(value) => { setQuery(value); setSelectedFood(null) }} resultCount={results.length} />
          <p className="catalog-note">Catalog nutrition values are estimates. Open a card’s nutrition reference for the basis and caveats.</p>
        </div>
        <FoodFilters selected={selectedCategory} onSelect={(category) => { setSelectedCategory(category); setSelectedFood(null) }} counts={counts} />
      </section>

      {selectedFood ? <div className="mt-5"><FoodCalculator key={selectedFood.id} food={selectedFood} onBack={() => setSelectedFood(null)} onAddToDiary={(meal, quantityGrams, date) => onAddToDiary(selectedFood, meal, quantityGrams, date)} /></div> : <section className="mt-5" aria-labelledby="results-heading">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="results-heading" className="text-sm font-semibold text-ink">{selectedCategory === 'All' ? 'All foods' : selectedCategory}</h2>
          <span className="text-xs text-muted">{results.length} {results.length === 1 ? 'food' : 'foods'}</span>
        </div>
        {results.length > 0 ? (
          <div id="food-results" className="food-grid">
            {results.map((food) => <FoodCard key={food.id} food={food} onSelect={setSelectedFood} />)}
          </div>
        ) : (
          <div id="food-results" className="panel">
            <div className="flex min-h-56 flex-col items-center justify-center px-6 text-center">
              <span className="empty-icon text-xl" aria-hidden="true">⌕</span>
              <h3 className="mt-4 text-sm font-semibold text-ink">No foods found</h3>
              <p className="mt-1 max-w-sm text-xs leading-5 text-muted">Try another spelling or clear your search and category filter to see the full catalog.</p>
              {(query || selectedCategory !== 'All') && <button type="button" className="button-secondary mt-4" onClick={() => { setQuery(''); setSelectedCategory('All') }}>Clear filters</button>}
            </div>
          </div>
        )}
      </section>}
      {!selectedFood && <p className="dashboard-footer"><span>Mixed-dish estimates are representative examples, not universal recipe values. Oil, ingredients and preparation change nutrition.</span></p>}
      {isAddingFood && <AddCustomFood onClose={() => setIsAddingFood(false)} onSaved={(food) => { setCustomFoods((current) => [food, ...current]); setSelectedFood(food); void cloudSync.queueUpsert('custom_foods', food.id, customFoodToCloud(food)) }} />}
    </>
  )
}
