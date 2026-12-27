import { foodCategories, type FoodCategory } from '../../types/food'

export type FoodFilter = FoodCategory | 'All'

export default function FoodFilters({ selected, onSelect, counts }: { selected: FoodFilter; onSelect: (category: FoodFilter) => void; counts: Map<string, number> }) {
  return <div className="food-filters" aria-label="Filter foods by category">
    {(['All', ...foodCategories] as FoodFilter[]).map((category) => <button type="button" key={category} className={`filter-chip ${selected === category ? 'filter-chip-active' : ''}`} aria-pressed={selected === category} onClick={() => onSelect(category)}>{category}<span>{counts.get(category) ?? 0}</span></button>)}
  </div>
}
