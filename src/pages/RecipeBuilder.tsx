import { useEffect, useMemo, useState } from 'react'
import FoodSearch from '../components/food/FoodSearch'
import { foodCategories, type Food, type FoodCategory } from '../types/food'
import type { RecipeDraft, RecipeIngredient, SavedRecipe } from '../types/recipe'
import { getAvailableFoods, searchFoods } from '../services/foodService'
import { addRecipeIngredient, createSavedRecipe, calculateRecipe, removeRecipeIngredient, updateRecipeIngredientQuantity } from '../services/recipeService'
import { deleteRecipe, loadCustomFoods, loadRecipes, saveRecipe } from '../services/userFoodService'
import { parseQuantityGrams } from '../services/nutritionCalculator'
import { useCloudRefreshVersion, useCloudSync } from '../components/CloudSyncGate'
import { recipeToCloud } from '../services/sync/mappers'

type IngredientLine = RecipeIngredient & { quantityText: string }

export default function RecipeBuilder() {
  const [recipes, setRecipes] = useState<SavedRecipe[]>(loadRecipes)
  const refreshVersion = useCloudRefreshVersion()
  const cloudSync = useCloudSync()
  const [isCreating, setIsCreating] = useState(false)
  const [editing, setEditing] = useState<SavedRecipe | null>(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  useEffect(() => { setRecipes(loadRecipes()) }, [refreshVersion])

  function onSaved(recipe: SavedRecipe) {
    setRecipes((current) => current.some((item) => item.id === recipe.id)
      ? current.map((item) => item.id === recipe.id ? recipe : item)
      : [recipe, ...current])
    setEditing(null)
    setIsCreating(false)
    setNotice(`${recipe.name} saved.`)
    setError('')
    void cloudSync.queueUpsert('recipes', recipe.id, recipeToCloud(recipe))
  }

  async function remove(recipe: SavedRecipe) {
    if (!window.confirm(`Delete “${recipe.name}” from your recipes?`)) return
    try {
      if (!await cloudSync.queueDelete('recipes', recipe.id)) throw new Error('The delete could not be queued, so the local recipe was kept.')
      setRecipes(deleteRecipe(recipe.id))
      await cloudSync.syncNow()
      setNotice('Recipe deleted.')
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The recipe could not be deleted.')
    }
  }

  return <>
    <section className="page-heading recipe-page-heading"><div><p className="eyebrow">YOUR RECIPE COLLECTION</p><h1 className="mt-2 text-[32px] font-semibold leading-tight tracking-[-0.055em] text-ink sm:text-[38px]">Recipe Builder</h1><p className="mt-2 max-w-xl text-sm leading-6 text-muted">Build a recipe from foods you already know. The estimate uses your ingredients and cooked yield.</p></div>{!isCreating && !editing && <button type="button" className="button-primary" onClick={() => { setIsCreating(true); setNotice('') }}>+ New recipe</button>}</section>
    {notice && <p className="recipe-notice" role="status">{notice}</p>}{error && <p className="diary-action-error" role="alert">{error}</p>}
    {(isCreating || editing) ? <RecipeForm key={editing?.id ?? 'new-recipe'} initialRecipe={editing ?? undefined} onCancel={() => { setIsCreating(false); setEditing(null) }} onSaved={onSaved} /> : <section className="mt-5" aria-label="Saved recipes">
      {recipes.length === 0 ? <div className="panel user-food-empty"><div className="empty-icon">✳</div><h2>No saved recipes yet</h2><p>Add ingredients to see a live estimate for the whole recipe, per 100 g, and per serving.</p><button type="button" className="button-primary mt-4" onClick={() => setIsCreating(true)}>Build your first recipe</button></div> : <div className="saved-recipe-grid">{recipes.map((recipe) => <article className="saved-recipe-card" key={recipe.id}>
        <div className="my-food-card-header"><div><h2>{recipe.name}</h2>{recipe.bengaliName && <p lang="bn">{recipe.bengaliName}</p>}</div><span className="food-category">{recipe.category}</span></div>
        <p className="my-food-preparation">{recipe.ingredients.length} ingredients · {formatAmount(recipe.calculation.effectiveFinishedWeightGrams)} g finished {recipe.calculation.usedEstimatedFinishedWeight ? '(estimated)' : ''}</p>
        <div className="saved-recipe-nutrition"><strong>{formatAmount(recipe.calculation.nutritionPer100g.caloriesKcal)} kcal</strong><span>per 100 g</span><p>P {formatAmount(recipe.calculation.nutritionPer100g.proteinG)} g · C {formatAmount(recipe.calculation.nutritionPer100g.carbohydratesG)} g · F {formatAmount(recipe.calculation.nutritionPer100g.fatG)} g</p></div>
        <p className="saved-recipe-serving">One serving: {formatAmount(recipe.calculation.servingWeightGrams)} g · {formatAmount(recipe.calculation.nutritionPerServing.caloriesKcal)} kcal</p>
        <div className="my-food-actions"><button type="button" className="button-secondary" onClick={() => setEditing(recipe)}>Edit</button><button type="button" className="remove-entry-button" onClick={() => remove(recipe)}>Delete</button></div>
      </article>)}</div>}
    </section>}
    <p className="diary-storage-note">Recipes and ingredients are stored in this browser and do not sync between devices.</p>
  </>
}

function RecipeForm({ initialRecipe, onCancel, onSaved }: { initialRecipe?: SavedRecipe; onCancel: () => void; onSaved: (recipe: SavedRecipe) => void }) {
  const refreshVersion = useCloudRefreshVersion()
  const availableFoods = useMemo(() => getAvailableFoods(loadCustomFoods()), [refreshVersion])
  const [name, setName] = useState(initialRecipe?.name ?? '')
  const [bengaliName, setBengaliName] = useState(initialRecipe?.bengaliName ?? '')
  const [category, setCategory] = useState<FoodCategory>(initialRecipe?.category ?? 'Bengali')
  const [preparationMethod, setPreparationMethod] = useState(initialRecipe?.preparationMethod ?? '')
  const [lines, setLines] = useState<IngredientLine[]>(initialRecipe?.ingredients.map((ingredient) => ({ ...ingredient, quantityText: String(ingredient.quantityGrams) })) ?? [])
  const [ingredientSearch, setIngredientSearch] = useState('')
  const [finalWeightText, setFinalWeightText] = useState(initialRecipe?.finalCookedWeightGrams === undefined ? '' : String(initialRecipe.finalCookedWeightGrams))
  const [portionMode, setPortionMode] = useState<'count' | 'weight'>(initialRecipe?.servingWeightGrams === undefined ? 'count' : 'weight')
  const [servingCountText, setServingCountText] = useState(String(initialRecipe?.servingCount ?? 4))
  const [servingWeightText, setServingWeightText] = useState(initialRecipe?.servingWeightGrams === undefined ? '' : String(initialRecipe.servingWeightGrams))
  const [error, setError] = useState('')
  const matches = useMemo(() => ingredientSearch.trim().length < 1 ? [] : searchFoods(availableFoods, ingredientSearch).slice(0, 8), [availableFoods, ingredientSearch])
  const invalidIngredient = lines.find((line) => parseQuantityGrams(line.quantityText).value === null)
  const parsedFinalWeight = finalWeightText.trim() ? parseQuantityGrams(finalWeightText) : undefined
  const parsedServingWeight = portionMode === 'weight' ? parseQuantityGrams(servingWeightText) : undefined
  const servingCount = Number(servingCountText)
  const draft = useMemo((): RecipeDraft | null => {
    if (!lines.length || invalidIngredient || (parsedFinalWeight && parsedFinalWeight.value === null) || (parsedServingWeight && parsedServingWeight.value === null)) return null
    if (portionMode === 'count' && (!Number.isFinite(servingCount) || servingCount <= 0)) return null
    return {
      name: name.trim() || 'Recipe in progress',
      bengaliName,
      category,
      preparationMethod,
      ingredients: lines.map(({ quantityText: _quantityText, ...ingredient }) => ({ ...ingredient, quantityGrams: parseQuantityGrams(_quantityText).value! })),
      finalCookedWeightGrams: parsedFinalWeight?.value ?? undefined,
      servingCount: portionMode === 'count' ? servingCount : 1,
      servingWeightGrams: portionMode === 'weight' ? parsedServingWeight?.value ?? undefined : undefined,
    }
  }, [lines, invalidIngredient, parsedFinalWeight, parsedServingWeight, portionMode, servingCount, name, bengaliName, category, preparationMethod])
  let calculation: ReturnType<typeof calculateRecipe> | null = null
  if (draft) {
    try { calculation = calculateRecipe(draft) } catch { calculation = null }
  }

  function addIngredient(food: Food) {
    const ingredient = addRecipeIngredient(lines, food)[lines.length]
    setLines((current) => [...current, { ...ingredient, quantityText: String(ingredient.quantityGrams) }])
    setIngredientSearch('')
  }

  function submit() {
    setError('')
    if (!name.trim()) { setError('Enter a recipe name.'); return }
    if (lines.length === 0) { setError('Add at least one ingredient.'); return }
    if (!draft) { setError('Check ingredient quantities and serving sizes; each value must be greater than zero.'); return }
    try {
      const recipe = initialRecipe
        ? { ...draft, id: initialRecipe.id, calculation: calculateRecipe(draft), createdAt: initialRecipe.createdAt, updatedAt: new Date().toISOString() }
        : createSavedRecipe(draft, new Date(), new Set(loadRecipes().map((recipe) => recipe.id)))
      onSaved(saveRecipe(recipe))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The recipe could not be saved.')
    }
  }

  return <section className="recipe-editor panel">
    <div className="recipe-editor-heading"><div><p className="eyebrow">{initialRecipe ? 'EDIT SAVED RECIPE' : 'NEW RECIPE'}</p><h2>{initialRecipe ? 'Update recipe' : 'Build a recipe'}</h2></div><button type="button" className="button-secondary" onClick={onCancel}>Cancel</button></div>
    <div className="recipe-editor-grid">
      <div className="recipe-editor-form">
        <label>Recipe name<input value={name} maxLength={100} onChange={(event) => setName(event.currentTarget.value)} placeholder="e.g. Sunday khichuri" /></label>
        <label>Bengali name <span className="optional-label">optional</span><input lang="bn" value={bengaliName} maxLength={100} onChange={(event) => setBengaliName(event.currentTarget.value)} placeholder="বাংলা নাম" /></label>
        <label>Category<select value={category} onChange={(event) => setCategory(event.currentTarget.value as FoodCategory)}>{foodCategories.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label>Preparation note <span className="optional-label">optional</span><textarea value={preparationMethod} maxLength={300} onChange={(event) => setPreparationMethod(event.currentTarget.value)} placeholder="How this recipe is prepared" rows={3} /></label>

        <div className="recipe-ingredient-heading"><div><h3>Ingredients</h3><p>Pick from the catalog or your saved foods.</p></div><span>{lines.length}</span></div>
        <div className="ingredient-search-wrap"><FoodSearch value={ingredientSearch} onChange={setIngredientSearch} resultCount={matches.length} /></div>
        {matches.length > 0 && <div className="ingredient-search-results">{matches.map((food) => <button type="button" key={food.id} onClick={() => addIngredient(food)}><span><strong>{food.name}</strong>{food.bengaliName && <small lang="bn">{food.bengaliName}</small>}</span><span>+ Add</span></button>)}</div>}
        {ingredientSearch.trim() && matches.length === 0 && <p className="ingredient-no-results">No foods match. Add a custom food in My Foods first.</p>}

        {lines.length === 0 ? <div className="recipe-no-ingredients">Search for an ingredient above to start your recipe.</div> : <div className="recipe-ingredient-list">{lines.map((line) => <div className="recipe-ingredient-row" key={line.id}>
          <div className="recipe-ingredient-name"><strong>{line.foodName}</strong>{line.bengaliName && <span lang="bn">{line.bengaliName}</span>}</div>
          <label><span className="sr-only">{line.foodName} quantity in grams</span><input type="number" min="0.1" step="0.1" value={line.quantityText} onChange={(event) => { const value = event.currentTarget.value; setLines((current) => current.map((item) => {
            if (item.id !== line.id) return item
            const parsed = parseQuantityGrams(value)
            const updated = parsed.value === null ? item : updateRecipeIngredientQuantity([item], item.id, parsed.value)[0]
            return { ...updated, quantityText: value }
          })) }} /></label><span className="ingredient-grams">g</span>
          <button type="button" className="remove-entry-button" onClick={() => setLines((current) => removeRecipeIngredient(current, line.id).map((item) => ({ ...item, quantityText: current.find((before) => before.id === item.id)?.quantityText ?? String(item.quantityGrams) })))} aria-label={`Remove ${line.foodName}`}>Remove</button>
        </div>)}</div>}

        <div className="recipe-yield-settings"><h3>Recipe yield</h3><label>Final cooked weight (grams) <span className="optional-label">optional</span><input type="number" min="0.1" step="0.1" value={finalWeightText} onChange={(event) => setFinalWeightText(event.currentTarget.value)} placeholder="Uses total ingredient weight if blank" /></label>
          <label>Serving calculation<select value={portionMode} onChange={(event) => setPortionMode(event.currentTarget.value as 'count' | 'weight')}><option value="count">Number of servings</option><option value="weight">Weight per serving</option></select></label>
          {portionMode === 'count' ? <label>Number of servings<input type="number" min="0.1" step="0.1" value={servingCountText} onChange={(event) => setServingCountText(event.currentTarget.value)} /></label> : <label>Serving weight (grams)<input type="number" min="0.1" step="0.1" value={servingWeightText} onChange={(event) => setServingWeightText(event.currentTarget.value)} /></label>}
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="dialog-actions"><button type="button" className="button-secondary" onClick={onCancel}>Cancel</button><button type="button" className="button-primary" onClick={submit}>Save recipe</button></div>
      </div>

      <aside className="recipe-live-summary" aria-live="polite"><div><p className="eyebrow">LIVE ESTIMATE</p><h3>Recipe nutrition</h3></div>{calculation ? <>
        <p className="recipe-yield-note">{calculation.usedEstimatedFinishedWeight ? `Using ingredient weight (${formatAmount(calculation.ingredientWeightGrams)} g) as estimated cooked yield.` : `Using your cooked weight (${formatAmount(calculation.effectiveFinishedWeightGrams)} g).`}</p>
        <h4>Whole recipe · {formatAmount(calculation.effectiveFinishedWeightGrams)} g</h4><NutritionTiles nutrition={calculation.totalNutrition} />
        <h4>Per 100 g</h4><NutritionTiles nutrition={calculation.nutritionPer100g} />
        <h4>Per serving · {formatAmount(calculation.servingWeightGrams)} g</h4><NutritionTiles nutrition={calculation.nutritionPerServing} />
      </> : <p className="recipe-live-empty">Add valid ingredients and serving details to see the nutrition estimate.</p>}</aside>
    </div>
  </section>
}

function NutritionTiles({ nutrition }: { nutrition: { caloriesKcal: number; proteinG: number; carbohydratesG: number; fatG: number } }) {
  return <div className="recipe-nutrition-tiles"><div><span>Calories</span><strong>{formatAmount(nutrition.caloriesKcal)} kcal</strong></div><div><span>Protein</span><strong>{formatAmount(nutrition.proteinG)} g</strong></div><div><span>Carbs</span><strong>{formatAmount(nutrition.carbohydratesG)} g</strong></div><div><span>Fat</span><strong>{formatAmount(nutrition.fatG)} g</strong></div></div>
}

function formatAmount(value: number): string {
  return new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format(value)
}
