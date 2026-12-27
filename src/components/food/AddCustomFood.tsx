import { useState, type FormEvent } from 'react'
import { foodCategories, type CustomFood, type FoodCategory } from '../../types/food'
import { createCustomFood, updateCustomFood } from '../../services/userFoodService'

type CustomFoodFormProps = { onSaved: (food: CustomFood) => void; onClose: () => void; initialFood?: CustomFood }

export default function AddCustomFood({ onSaved, onClose, initialFood }: CustomFoodFormProps) {
  const [error, setError] = useState('')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)
    const numeric = (field: string) => Number(form.get(field))
    try {
      const input = {
        name: String(form.get('name') ?? ''), bengaliName: String(form.get('bengaliName') ?? ''),
        alternativeNames: String(form.get('alternativeNames') ?? '').split(',').map((name) => name.trim()),
        category: String(form.get('category')) as FoodCategory,
        preparationMethod: String(form.get('preparationMethod') ?? '').trim() || 'Custom food; preparation details not provided.',
        nutritionPer100g: { caloriesKcal: numeric('calories'), proteinG: numeric('protein'), carbohydratesG: numeric('carbohydrates'), fatG: numeric('fat') },
        defaultServing: { label: `${numeric('serving')} g serving`, grams: numeric('serving') },
      }
      const food = initialFood ? updateCustomFood(initialFood.id, input) : createCustomFood(input)
      onSaved(food)
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Food could not be saved. Please try again.')
    }
  }

  return <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="custom-dialog" role="dialog" aria-modal="true" aria-labelledby="custom-food-title">
      <div className="panel-heading"><div><p className="eyebrow">PERSONAL CATALOG</p><h2 id="custom-food-title" className="mt-1 text-lg font-semibold text-ink">Add a custom food</h2></div><button type="button" className="dialog-close" onClick={onClose} aria-label="Close form">×</button></div>
      <form className="custom-form" onSubmit={submit}>
        <label>Food name<input name="name" required maxLength={80} defaultValue={initialFood?.name ?? ''} placeholder="e.g. Homemade lentil soup" /></label>
        <label>Bengali name <span className="optional-label">optional</span><input name="bengaliName" maxLength={80} lang="bn" defaultValue={initialFood?.bengaliName ?? ''} placeholder="বাংলা নাম" /></label>
        <label>Alternative names <span className="optional-label">comma separated</span><input name="alternativeNames" maxLength={160} defaultValue={initialFood?.alternativeNames.join(', ') ?? ''} placeholder="another name, transliteration" /></label>
        <label>Category<select name="category" defaultValue={initialFood?.category ?? 'Bengali'}>{foodCategories.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
        <label>Preparation note <span className="optional-label">optional</span><input name="preparationMethod" maxLength={160} defaultValue={initialFood?.preparationMethod ?? ''} placeholder="Recipe, cooking method, or brand" /></label>
        <p className="form-label">Nutrition per 100 g <span className="optional-label">estimated, user entered</span></p>
        <div className="nutrition-input-grid"><label>Calories<input name="calories" type="number" min="0" max="10000" step="0.1" defaultValue={initialFood?.nutritionPer100g.caloriesKcal ?? ''} required /></label><label>Protein (g)<input name="protein" type="number" min="0" max="1000" step="0.1" defaultValue={initialFood?.nutritionPer100g.proteinG ?? ''} required /></label><label>Carbohydrates (g)<input name="carbohydrates" type="number" min="0" max="1000" step="0.1" defaultValue={initialFood?.nutritionPer100g.carbohydratesG ?? ''} required /></label><label>Fat (g)<input name="fat" type="number" min="0" max="1000" step="0.1" defaultValue={initialFood?.nutritionPer100g.fatG ?? ''} required /></label></div>
        <label>Default serving size (grams)<input name="serving" type="number" min="1" max="10000" step="1" defaultValue={initialFood?.defaultServing.grams ?? 100} required /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="dialog-actions"><button type="button" className="button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button-primary">{initialFood ? 'Save changes' : 'Save food'}</button></div>
      </form>
    </section>
  </div>
}
