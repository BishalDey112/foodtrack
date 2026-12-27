import { useEffect, useMemo, useState } from 'react'
import AddCustomFood from '../components/food/AddCustomFood'
import { searchFoods } from '../services/foodService'
import { deleteCustomFood, loadCustomFoods } from '../services/userFoodService'
import type { CustomFood } from '../types/food'
import { useCloudRefreshVersion, useCloudSync } from '../components/CloudSyncGate'
import { customFoodToCloud } from '../services/sync/mappers'

export default function MyFoods() {
  const [foods, setFoods] = useState<CustomFood[]>(loadCustomFoods)
  const refreshVersion = useCloudRefreshVersion()
  const cloudSync = useCloudSync()
  const [query, setQuery] = useState('')
  const [editingFood, setEditingFood] = useState<CustomFood | null>(null)
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  const results = useMemo(() => searchFoods(foods, query), [foods, query])
  useEffect(() => { setFoods(loadCustomFoods()) }, [refreshVersion])

  async function removeFood(food: CustomFood) {
    if (!window.confirm(`Delete “${food.name}” from My Foods?`)) return
    try {
      if (!await cloudSync.queueDelete('custom_foods', food.id)) throw new Error('The delete could not be queued, so the local food was kept.')
      setFoods(deleteCustomFood(food.id))
      await cloudSync.syncNow()
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The food could not be deleted.')
    }
  }

  function saveFood(food: CustomFood) {
    setFoods((current) => current.some((item) => item.id === food.id)
      ? current.map((item) => item.id === food.id ? food : item)
      : [food, ...current])
    setEditingFood(null)
    setAdding(false)
    void cloudSync.queueUpsert('custom_foods', food.id, customFoodToCloud(food))
  }

  return <>
    <section className="page-heading user-food-heading"><div><p className="eyebrow">YOUR PERSONAL CATALOG</p><h1 className="mt-2 text-[32px] font-semibold leading-tight tracking-[-0.055em] text-ink sm:text-[38px]">My Foods</h1><p className="mt-2 text-sm leading-6 text-muted">Create and maintain foods for your own recipes and diary.</p></div><button type="button" className="button-primary" onClick={() => setAdding(true)}>+ Add custom food</button></section>
    <section className="user-food-search panel"><label className="sr-only" htmlFor="my-food-search">Search my foods</label><span aria-hidden="true">⌕</span><input id="my-food-search" type="search" value={query} onChange={(event) => setQuery(event.currentTarget.value)} placeholder="Search your foods…" /><span>{results.length}</span></section>
    {error && <p className="diary-action-error" role="alert">{error}</p>}
    <section className="mt-5" aria-label="Saved custom foods">
      {results.length === 0 ? <div className="panel user-food-empty"><div className="empty-icon">✳</div><h2>{foods.length === 0 ? 'Your personal foods will appear here' : 'No matching foods'}</h2><p>{foods.length === 0 ? 'Add a food with its estimated nutrition to use it in search, recipes, and the diary.' : 'Try another name or clear your search.'}</p>{foods.length === 0 ? <button type="button" className="button-primary mt-4" onClick={() => setAdding(true)}>Add your first food</button> : <button type="button" className="button-secondary mt-4" onClick={() => setQuery('')}>Clear search</button>}</div> : <div className="my-food-grid">{results.map((food) => <article className="my-food-card" key={food.id}>
        <div className="my-food-card-header"><div><h2>{food.name}</h2>{food.bengaliName && <p lang="bn">{food.bengaliName}</p>}</div><span className="food-category">{food.category}</span></div>
        <p className="my-food-preparation">{food.preparationMethod || 'No preparation note.'}</p>
        <div className="my-food-values"><strong>{food.nutritionPer100g.caloriesKcal} kcal</strong><span>per 100 g</span><p>P {food.nutritionPer100g.proteinG} g · C {food.nutritionPer100g.carbohydratesG} g · F {food.nutritionPer100g.fatG} g</p></div>
        <div className="my-food-serving">Serving: {food.defaultServing.grams} g</div>
        <div className="my-food-actions"><button type="button" className="button-secondary" onClick={() => setEditingFood(food)}>Edit</button><button type="button" className="remove-entry-button" onClick={() => removeFood(food)}>Delete</button></div>
      </article>)}</div>}
    </section>
    <p className="diary-storage-note">Custom foods are stored in this browser and do not sync between devices.</p>
    {(adding || editingFood) && <AddCustomFood key={editingFood?.id ?? 'new'} initialFood={editingFood ?? undefined} onClose={() => { setAdding(false); setEditingFood(null) }} onSaved={saveFood} />}
  </>
}
