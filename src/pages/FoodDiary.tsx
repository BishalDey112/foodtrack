import { useEffect, useState } from 'react'
import type { FoodDiaryEntry, MealType } from '../types/diary'
import { mealTypes } from '../types/diary'
import { getDiaryEntries, getLocalDateKey, removeDiaryEntry, shiftLocalDate, summarizeDiary, updateDiaryEntryQuantity } from '../services/diaryService'
import { parseQuantityGrams } from '../services/nutritionCalculator'
import { formatDisplayDate, loadPreferences } from '../services/preferencesService'
import { useCloudRefreshVersion, useCloudSync } from '../components/CloudSyncGate'
import { diaryEntryToCloud } from '../services/sync/mappers'

type FoodDiaryProps = { onTodayEntriesChange: (entries: FoodDiaryEntry[]) => void }

function formatDiaryDate(dateKey: string): string {
  return formatDisplayDate(dateKey, loadPreferences().dateFormat)
}

export default function FoodDiary({ onTodayEntriesChange }: FoodDiaryProps) {
  const cloudSync = useCloudSync()
  const refreshVersion = useCloudRefreshVersion()
  const [date, setDate] = useState(() => getLocalDateKey(new Date()))
  const [entries, setEntries] = useState<FoodDiaryEntry[]>(() => getDiaryEntries(getLocalDateKey(new Date())))
  const [actionError, setActionError] = useState('')
  const today = getLocalDateKey(new Date())
  const summary = summarizeDiary(entries)
  useEffect(() => { setEntries(getDiaryEntries(date)) }, [date, refreshVersion])

  function changeDate(nextDate: string) {
    setDate(nextDate)
    setEntries(getDiaryEntries(nextDate))
    setActionError('')
  }

  function publishEntries(nextEntries: FoodDiaryEntry[]) {
    setEntries(nextEntries)
    if (date === today) onTodayEntriesChange(nextEntries)
  }

  async function removeEntry(entryId: string) {
    setActionError('')
    try {
      const current = entries.find((entry) => entry.id === entryId)
      if (current && !await cloudSync.queueDelete('diary_entries', current.id)) throw new Error('The delete could not be queued, so the diary entry was kept.')
      publishEntries(removeDiaryEntry(date, entryId))
      await cloudSync.syncNow()
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'The entry could not be removed.')
    }
  }

  async function updateQuantity(entryId: string, input: string) {
    const parsed = parseQuantityGrams(input)
    if (parsed.value === null) throw new Error(parsed.error)
    const nextEntries = updateDiaryEntryQuantity(date, entryId, parsed.value)
    publishEntries(nextEntries)
    const updated = nextEntries.find((entry) => entry.id === entryId)
    if (updated) await cloudSync.queueUpsert('diary_entries', updated.id, diaryEntryToCloud(updated))
  }

  return <>
    <section className="page-heading diary-page-heading">
      <div><p className="eyebrow">YOUR DAILY LOG</p><h1 className="mt-2 text-[32px] font-semibold leading-tight tracking-[-0.055em] text-ink sm:text-[38px]">Food diary</h1><p className="mt-2 text-sm leading-6 text-muted">A simple record of what you ate, by meal.</p></div>
      <div className="diary-date-controls">
        <button type="button" className="date-step-button" onClick={() => changeDate(shiftLocalDate(date, -1))} aria-label="View previous day">←</button>
        <span className="diary-date-label">{formatDiaryDate(date)}</span>
        <button type="button" className="date-step-button" onClick={() => changeDate(shiftLocalDate(date, 1))} aria-label="View next day">→</button>
        {date !== today && <button type="button" className="button-secondary today-button" onClick={() => changeDate(today)}>Today</button>}
      </div>
    </section>

    {actionError && <p className="diary-action-error" role="alert">{actionError}</p>}

    <section className="diary-summary-panel" aria-labelledby="daily-summary-title">
      <div className="diary-summary-heading"><div><p className="eyebrow">DAILY SUMMARY</p><h2 id="daily-summary-title" className="mt-1 text-base font-semibold text-ink">Nutrition for {date === today ? 'today' : formatDiaryDate(date)}</h2></div><span className="diary-food-count">{summary.foodCount} {summary.foodCount === 1 ? 'food' : 'foods'} logged</span></div>
      {summary.foodCount === 0 ? <div className="diary-summary-empty">Your totals will appear here after you add food from the calculator.</div> : <>
        <div className="diary-summary-metrics">
          <SummaryMetric label="Calories" value={summary.caloriesKcal} unit="kcal" />
          <SummaryMetric label="Protein" value={summary.proteinG} unit="g" />
          <SummaryMetric label="Carbohydrates" value={summary.carbohydratesG} unit="g" />
          <SummaryMetric label="Fat" value={summary.fatG} unit="g" />
        </div>
        <div className="meal-calorie-breakdown"><h3>Calories by meal</h3>{mealTypes.map((meal) => <MealCalorieRow key={meal} meal={meal} calories={summary.mealCalories[meal]} total={summary.caloriesKcal} />)}</div>
      </>}
    </section>

    <section className="diary-meals" aria-label="Meals for selected date">
      {mealTypes.map((meal) => <MealSection key={meal} meal={meal} entries={entries.filter((entry) => entry.meal === meal)} onRemove={removeEntry} onUpdate={updateQuantity} />)}
    </section>
    <p className="diary-storage-note">Diary entries are stored in this browser only and do not sync between devices.</p>
  </>
}

function SummaryMetric({ label, value, unit }: { label: string; value: number; unit: string }) {
  return <div className="diary-summary-metric"><span>{label}</span><strong>{formatAmount(value)} <small>{unit}</small></strong></div>
}

function MealCalorieRow({ meal, calories, total }: { meal: MealType; calories: number; total: number }) {
  const portion = total > 0 ? Math.min(100, (calories / total) * 100) : 0
  return <div className="meal-calorie-row"><span>{meal}</span><div className="meal-calorie-track"><span style={{ width: `${portion}%` }} /></div><strong>{formatAmount(calories)} kcal</strong></div>
}

function MealSection({ meal, entries, onRemove, onUpdate }: { meal: MealType; entries: FoodDiaryEntry[]; onRemove: (entryId: string) => void; onUpdate: (entryId: string, quantity: string) => Promise<void> }) {
  const calories = entries.reduce((total, entry) => total + entry.nutrition.caloriesKcal, 0)
  return <section className="meal-section" aria-labelledby={`meal-${meal}`}>
    <div className="meal-section-heading"><div><h2 id={`meal-${meal}`} className="text-sm font-semibold text-ink">{meal}</h2><p>{entries.length} {entries.length === 1 ? 'entry' : 'entries'}</p></div><strong>{formatAmount(calories)} <span>kcal</span></strong></div>
    {entries.length === 0 ? <div className="meal-empty">Nothing logged for {meal.toLowerCase()} yet.</div> : <div className="diary-entry-list">{entries.map((entry) => <DiaryEntryRow key={entry.id} entry={entry} onRemove={onRemove} onUpdate={onUpdate} />)}</div>}
  </section>
}

function DiaryEntryRow({ entry, onRemove, onUpdate }: { entry: FoodDiaryEntry; onRemove: (entryId: string) => void; onUpdate: (entryId: string, quantity: string) => Promise<void> }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(String(entry.quantityGrams))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function saveQuantity() {
    setError('')
    setSaving(true)
    try {
      await onUpdate(entry.id, draft)
      setEditing(false)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Enter a positive quantity in grams.')
    } finally { setSaving(false) }
  }

  return <article className="diary-entry-row">
    <div className="diary-entry-main"><div className="diary-entry-title"><strong>{entry.foodName}</strong>{entry.bengaliName && <span lang="bn">{entry.bengaliName}</span>}</div>
      {editing ? <div className="entry-edit-controls"><label><span className="sr-only">Quantity in grams</span><input type="text" inputMode="decimal" value={draft} onChange={(event) => setDraft(event.currentTarget.value)} aria-invalid={Boolean(error)} /></label><span>g</span><button type="button" className="entry-action-link" disabled={saving} onClick={() => void saveQuantity()}>{saving ? 'Saving…' : 'Save'}</button><button type="button" className="entry-action-link" disabled={saving} onClick={() => { setDraft(String(entry.quantityGrams)); setError(''); setEditing(false) }}>Cancel</button></div> : <div className="diary-entry-quantity">{formatAmount(entry.quantityGrams)} g <button type="button" className="entry-action-link" onClick={() => setEditing(true)}>Edit quantity</button></div>}
      {error && <p className="entry-edit-error" role="alert">{error}</p>}
    </div>
    <div className="diary-entry-nutrients"><span><b>{formatAmount(entry.nutrition.caloriesKcal)}</b> kcal</span><span>P <b>{formatAmount(entry.nutrition.proteinG)}</b> g</span><span>C <b>{formatAmount(entry.nutrition.carbohydratesG)}</b> g</span><span>F <b>{formatAmount(entry.nutrition.fatG)}</b> g</span></div>
    <button type="button" className="remove-entry-button" onClick={() => onRemove(entry.id)} aria-label={`Remove ${entry.foodName} from ${entry.meal}`}>Remove</button>
  </article>
}

function formatAmount(value: number): string {
  return new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format(value)
}
