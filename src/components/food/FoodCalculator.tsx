import { useRef, useState } from 'react'
import type { Food } from '../../types/food'
import { calculateNutrition, parseQuantityGrams } from '../../services/nutritionCalculator'
import { mealTypes, type MealType } from '../../types/diary'
import { getLocalDateKey, isLocalDateKey } from '../../services/dateService'

type FoodCalculatorProps = { food: Food; onBack: () => void; onAddToDiary: (meal: MealType, quantityGrams: number, date: string) => void | Promise<void> }
const quickQuantities = [50, 100, 150, 200, 250]

function displayAmount(value: number, maximumFractionDigits = 1): string {
  return new Intl.NumberFormat('en', { maximumFractionDigits }).format(value)
}

export default function FoodCalculator({ food, onBack, onAddToDiary }: FoodCalculatorProps) {
  const [quantityText, setQuantityText] = useState(String(food.defaultServing.grams))
  const [meal, setMeal] = useState<MealType | ''>('')
  const [date, setDate] = useState(() => getLocalDateKey(new Date()))
  const [dateError, setDateError] = useState('')
  const [mealError, setMealError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const submissionLock = useRef(false)
  const parsed = parseQuantityGrams(quantityText)
  const nutrition = parsed.value === null ? null : calculateNutrition(food.nutritionPer100g, parsed.value)

  async function addToDiary() {
    setConfirmation('')
    setSaveError('')
    if (!meal) {
      setMealError('Choose a meal before adding this food.')
      return
    }
    setMealError('')
    if (!isLocalDateKey(date)) {
      setDateError('Choose a valid diary date.')
      return
    }
    setDateError('')
    if (parsed.value === null || submissionLock.current) return

    submissionLock.current = true
    setIsSaving(true)
    try {
      await onAddToDiary(meal, parsed.value, date)
      setConfirmation(`${food.name} added to ${meal} on ${date}.`)
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'The food could not be added. Please try again.')
    } finally {
      submissionLock.current = false
      setIsSaving(false)
    }
  }

  return <section className="calculator-panel" aria-labelledby="calculator-title">
    <div className="calculator-header">
      <div>
        <p className="eyebrow">ESTIMATED NUTRITION</p>
        <h2 id="calculator-title" className="mt-1 text-xl font-semibold tracking-[-0.035em] text-ink">{food.name}</h2>
        {food.bengaliName && <p lang="bn" className="mt-1 text-sm text-muted">{food.bengaliName}</p>}
      </div>
      <button type="button" className="button-secondary" onClick={onBack}>← <span>Back to foods</span></button>
    </div>

    <div className="calculator-food-detail">
      <div><span className="detail-label">PREPARATION</span><p>{food.preparationMethod}</p></div>
      <div><span className="detail-label">DEFAULT SERVING</span><p>{food.defaultServing.label}</p></div>
    </div>

    <section className="per-100-section" aria-label="Nutrition per 100 grams">
      <div className="per-100-heading"><h3>Nutrition per 100 g</h3><span>ESTIMATE</span></div>
      <dl className="per-100-grid">
        <div><dt>Calories</dt><dd>{displayAmount(food.nutritionPer100g.caloriesKcal)} kcal</dd></div>
        <div><dt>Protein</dt><dd>{displayAmount(food.nutritionPer100g.proteinG)} g</dd></div>
        <div><dt>Carbohydrates</dt><dd>{displayAmount(food.nutritionPer100g.carbohydratesG)} g</dd></div>
        <div><dt>Fat</dt><dd>{displayAmount(food.nutritionPer100g.fatG)} g</dd></div>
      </dl>
      <details className="calculator-reference"><summary>Nutrition reference and notes</summary><p>{food.nutritionReference.url ? <><a href={food.nutritionReference.url} target="_blank" rel="noreferrer">{food.nutritionReference.name}</a> · </> : <>{food.nutritionReference.name} · </>}{food.nutritionReference.note}</p></details>
    </section>

    <section className="quantity-section" aria-labelledby="quantity-title">
      <div className="quantity-title-row"><div><h3 id="quantity-title" className="text-sm font-semibold text-ink">Choose a quantity</h3><p className="mt-1 text-xs text-muted">Enter the amount you plan to measure.</p></div><label className="quantity-input-label" htmlFor="quantity-grams">GRAMS</label></div>
      <div className={`quantity-entry ${parsed.error ? 'quantity-entry-invalid' : ''}`}>
        <input id="quantity-grams" type="text" inputMode="decimal" autoComplete="off" value={quantityText} onChange={(event) => setQuantityText(event.currentTarget.value)} aria-invalid={parsed.error !== null} aria-describedby={parsed.error ? 'quantity-error' : 'quantity-help'} />
        <span>g</span>
      </div>
      {parsed.error ? <p id="quantity-error" className="quantity-error" role="alert">{parsed.error}</p> : <p id="quantity-help" className="quantity-help">Decimal quantities are supported.</p>}
      <div className="quantity-presets" aria-label="Common quantities">
        {quickQuantities.map((grams) => <button key={grams} type="button" className={`quantity-preset ${parsed.value === grams ? 'quantity-preset-active' : ''}`} aria-pressed={parsed.value === grams} onClick={() => setQuantityText(String(grams))}>{grams} g</button>)}
        <button type="button" className={`quantity-preset quantity-default-preset ${parsed.value === food.defaultServing.grams ? 'quantity-preset-active' : ''}`} aria-pressed={parsed.value === food.defaultServing.grams} onClick={() => setQuantityText(String(food.defaultServing.grams))}>Serving · {food.defaultServing.grams} g</button>
      </div>
    </section>

    <section className="add-diary-section" aria-label="Add food to daily diary">
      <div className="meal-choice-block">
        <label htmlFor="meal-choice">Add this food to</label>
        <select id="meal-choice" value={meal} aria-invalid={Boolean(mealError)} aria-describedby={mealError ? 'meal-choice-error' : undefined} onChange={(event) => { setMeal(event.currentTarget.value as MealType | ''); setMealError(''); setConfirmation('') }}>
          <option value="">Choose a meal</option>
          {mealTypes.map((mealType) => <option key={mealType} value={mealType}>{mealType}</option>)}
        </select>
      </div>
      <div className="meal-choice-block">
        <label htmlFor="diary-entry-date">Diary date</label>
        <input id="diary-entry-date" type="date" value={date} aria-invalid={Boolean(dateError)} aria-describedby={dateError ? 'diary-date-error' : undefined} onChange={(event) => { setDate(event.currentTarget.value); setDateError(''); setConfirmation('') }} />
      </div>
      <button type="button" className="button-primary diary-add-button" disabled={isSaving || parsed.value === null} onClick={addToDiary}>{isSaving ? 'Adding…' : 'Add to diary'}</button>
      {mealError && <p id="meal-choice-error" className="quantity-error" role="alert">{mealError}</p>}
      {dateError && <p id="diary-date-error" className="quantity-error" role="alert">{dateError}</p>}
      {saveError && <p className="quantity-error" role="alert">{saveError}</p>}
      {confirmation && <p className="diary-confirmation" role="status">{confirmation}</p>}
    </section>

    <section className="calculated-section" aria-live="polite" aria-labelledby="calculated-title">
      <div className="section-heading"><div><h3 id="calculated-title" className="text-sm font-semibold text-ink">For {parsed.value === null ? 'your quantity' : `${displayAmount(parsed.value)} g`}</h3><p className="mt-1 text-xs text-muted">Calculated from nutrition per 100 g</p></div><span className="estimate-label"><span className="estimate-dot" />ESTIMATE</span></div>
      {nutrition ? <div className="calculated-grid">
        <NutritionResult label="Calories" value={nutrition.caloriesKcal} unit="kcal" tint="metric-sand" />
        <NutritionResult label="Protein" value={nutrition.proteinG} unit="g" tint="metric-lilac" />
        <NutritionResult label="Carbohydrates" value={nutrition.carbohydratesG} unit="g" tint="metric-peach" />
        <NutritionResult label="Fat" value={nutrition.fatG} unit="g" tint="metric-green" />
      </div> : <p className="calculator-invalid-state">Enter a valid positive quantity to see the calculation.</p>}
    </section>

    <p className="calculator-note">Values are estimates. Recipe ingredients and preparation methods can change the actual nutrition.</p>
  </section>
}

function NutritionResult({ label, value, unit, tint }: { label: string; value: number; unit: string; tint: string }) {
  return <article className="nutrition-result"><span className={`metric-icon ${tint}`} aria-hidden="true">{label === 'Calories' ? '◌' : label === 'Protein' ? '◈' : label === 'Carbohydrates' ? '⌁' : '◍'}</span><p>{label}</p><strong>{displayAmount(value)}</strong><span className="result-unit">{unit}</span></article>
}
