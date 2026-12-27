type FoodSearchProps = { value: string; onChange: (value: string) => void; resultCount: number }

export default function FoodSearch({ value, onChange, resultCount }: FoodSearchProps) {
  return <div className="food-search-wrap">
    <label className="sr-only" htmlFor="food-search">Search foods by name, Bengali name, or alternative name</label>
    <span className="search-glyph" aria-hidden="true">⌕</span>
    <input id="food-search" className="food-search" type="search" value={value} onChange={(event) => onChange(event.currentTarget.value)} placeholder="Search rice, মাছ, roti…" autoComplete="off" aria-controls="food-results" />
    {value && <button className="clear-search" type="button" onClick={() => onChange('')} aria-label="Clear search">×</button>}
    <span className="search-count" aria-live="polite">{resultCount}</span>
  </div>
}
