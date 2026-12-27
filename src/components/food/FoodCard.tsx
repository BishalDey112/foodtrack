import type { Food } from '../../types/food'

export default function FoodCard({ food, onSelect }: { food: Food; onSelect: (food: Food) => void }) {
  const { caloriesKcal, proteinG, carbohydratesG, fatG } = food.nutritionPer100g
  return <article className="food-card">
    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-x-2 gap-y-1"><h3 className="text-sm font-semibold text-ink">{food.name}</h3>{food.origin === 'custom' && <span className="custom-badge">YOUR FOOD</span>}</div>{food.bengaliName && <p lang="bn" className="mt-1 text-xs text-muted">{food.bengaliName}</p>}</div><span className="food-category">{food.category}</span></div>
    <div className="food-energy"><strong>{caloriesKcal}</strong><span>kcal / 100 g</span><span className="estimate-mini">EST.</span></div>
    <dl className="food-macros"><div><dt>Protein</dt><dd>{proteinG} g</dd></div><div><dt>Carbs</dt><dd>{carbohydratesG} g</dd></div><div><dt>Fat</dt><dd>{fatG} g</dd></div></dl>
    <p className="food-preparation">{food.preparationMethod}</p>
    <p className="food-serving">Typical serving: {food.defaultServing.grams} g</p>
    <details className="food-source"><summary>Nutrition reference</summary><p>{food.nutritionReference.url ? <><a href={food.nutritionReference.url} target="_blank" rel="noreferrer">{food.nutritionReference.name}</a> · </> : <>{food.nutritionReference.name} · </>}{food.nutritionReference.note}</p></details>
    <div className="food-card-actions">
      <button type="button" className="food-card-action" onClick={() => onSelect(food)}>Calculate nutrition <span aria-hidden="true">→</span></button>
      <button type="button" className="food-card-quick-add" onClick={() => onSelect(food)} aria-label={`Quick add ${food.name}`} title={`Add ${food.name} to a diary meal`}><span aria-hidden="true">+</span></button>
    </div>
  </article>
}
