import { useEffect, useMemo, useState } from 'react'
import { filterDiaryHistory, getAllDiaryEntries, getLocalDateKey, shiftLocalDate, summarizeDiary, type DiaryHistoryPeriod, type DiaryMealFilter } from '../services/diaryService'
import { filterWorkouts } from '../services/workoutService'
import { formatDisplayDate, loadPreferences } from '../services/preferencesService'
import { mealTypes, type FoodDiaryEntry } from '../types/diary'
import { workoutCategories, type WorkoutEntry, type WorkoutPeriod } from '../types/workout'
import { useCloudRefreshVersion } from '../components/CloudSyncGate'

const periods: DiaryHistoryPeriod[] = ['Today', 'Last 7 days', 'Last 30 days', 'All time']
type HistoryProps = { workouts: WorkoutEntry[] }

export default function History({ workouts }: HistoryProps) {
  const refreshVersion = useCloudRefreshVersion()
  const [period, setPeriod] = useState<DiaryHistoryPeriod>('Last 7 days')
  const [meal, setMeal] = useState<DiaryMealFilter>('All meals')
  const [category, setCategory] = useState('All categories')
  const [specificDate, setSpecificDate] = useState('')
  const [diaryEntries, setDiaryEntries] = useState<FoodDiaryEntry[]>(getAllDiaryEntries)
  const format = loadPreferences().dateFormat
  const selectedFood = useMemo(() => specificDate
    ? diaryEntries.filter((entry) => entry.date === specificDate && (meal === 'All meals' || entry.meal === meal))
    : filterDiaryHistory(diaryEntries, period, meal), [diaryEntries, specificDate, meal, period])
  const selectedWorkouts = useMemo(() => {
    const selectedCategory = category === 'All categories' ? 'All categories' : category as typeof workoutCategories[number]
    return specificDate
      ? workouts.filter((workout) => workout.date === specificDate && (selectedCategory === 'All categories' || workout.category === selectedCategory))
      : filterWorkouts(workouts, period as WorkoutPeriod, selectedCategory)
  }, [workouts, specificDate, category, period])
  const groups = useMemo(() => {
    const byDate = new Map<string, FoodDiaryEntry[]>()
    for (const entry of selectedFood) byDate.set(entry.date, [...(byDate.get(entry.date) ?? []), entry])
    return [...byDate.entries()].sort(([a], [b]) => b.localeCompare(a))
  }, [selectedFood])
  const workoutMinutes = selectedWorkouts.reduce((total, item) => total + item.durationMinutes, 0)
  useEffect(() => { setDiaryEntries(getAllDiaryEntries()) }, [refreshVersion])

  function stepDate(offset: number) {
    setSpecificDate(shiftLocalDate(specificDate || getLocalDateKey(new Date()), offset))
  }

  return <>
    <section className="page-heading history-page-heading"><div><p className="eyebrow">YOUR RECORDS</p><h1 className="mt-2 text-[32px] font-semibold leading-tight tracking-[-0.055em] text-ink sm:text-[38px]">History</h1><p className="mt-2 text-sm leading-6 text-muted">Browse your saved food and activity records.</p></div><div className="history-date-controls"><button type="button" className="date-step-button" aria-label="Previous day" onClick={() => stepDate(-1)}>←</button><label><span className="sr-only">Choose a specific history date</span><input type="date" value={specificDate} onChange={(event) => setSpecificDate(event.currentTarget.value)} /></label><button type="button" className="date-step-button" aria-label="Next day" onClick={() => stepDate(1)}>→</button>{specificDate && <button type="button" className="button-secondary" onClick={() => setSpecificDate('')}>Clear date</button>}</div></section>
    <section className="history-filter-panel panel" aria-label="History filters"><label>Time range<select value={period} onChange={(event) => { setPeriod(event.currentTarget.value as DiaryHistoryPeriod); setSpecificDate('') }}>{periods.map((item) => <option key={item}>{item}</option>)}</select></label><label>Food meal<select value={meal} onChange={(event) => setMeal(event.currentTarget.value as DiaryMealFilter)}><option>All meals</option>{mealTypes.map((item) => <option key={item}>{item}</option>)}</select></label><label>Workout category<select value={category} onChange={(event) => setCategory(event.currentTarget.value)}><option>All categories</option>{workoutCategories.map((item) => <option key={item}>{item}</option>)}</select></label></section>

    <section className="history-workout-summary" aria-label="Filtered workout totals"><article><span>Workout sessions</span><strong>{selectedWorkouts.length}</strong></article><article><span>Activity duration</span><strong>{formatNumber(workoutMinutes)} <small>min</small></strong></article></section>

    <section className="history-section" aria-labelledby="food-history-title"><div className="section-heading"><div><h2 id="food-history-title">Food history</h2><p>{selectedFood.length} {selectedFood.length === 1 ? 'entry' : 'entries'} in this view</p></div></div>{groups.length === 0 ? <div className="panel history-empty"><h3>No food history for these filters</h3><p>Entries appear here after food is added to your diary.</p></div> : <div className="history-day-list">{groups.map(([date, entries]) => <FoodDay key={date} date={date} entries={entries} dateFormat={format} />)}</div>}</section>

    <section className="history-section" aria-labelledby="workout-history-title"><div className="section-heading"><div><h2 id="workout-history-title">Workout history</h2><p>{selectedWorkouts.length} {selectedWorkouts.length === 1 ? 'session' : 'sessions'} · {formatNumber(workoutMinutes)} minutes</p></div></div>{selectedWorkouts.length === 0 ? <div className="panel history-empty"><h3>No workout history for these filters</h3><p>Recorded workouts will appear here when they match your selected date range and category.</p></div> : <div className="history-workout-list">{selectedWorkouts.map((workout) => <article className="history-workout-row" key={workout.id}><div><h3>{workout.name}</h3><p>{workout.category}{workout.notes ? ` · ${workout.notes}` : ''}</p></div><strong>{formatNumber(workout.durationMinutes)} min</strong><time dateTime={workout.date}>{formatDisplayDate(workout.date, format)}</time></article>)}</div>}</section>
  </>
}

function FoodDay({ date, entries, dateFormat }: { date: string; entries: FoodDiaryEntry[]; dateFormat: ReturnType<typeof loadPreferences>['dateFormat'] }) {
  const total = summarizeDiary(entries)
  return <section className="history-day panel"><div className="history-day-heading"><div><h3>{formatDisplayDate(date, dateFormat)}</h3><p>{total.foodCount} {total.foodCount === 1 ? 'food' : 'foods'}</p></div><div><strong>{formatNumber(total.caloriesKcal)} kcal</strong><small>P {formatNumber(total.proteinG)} g · C {formatNumber(total.carbohydratesG)} g · F {formatNumber(total.fatG)} g</small></div></div><div className="history-entry-list">{entries.map((entry) => <article className="history-food-row" key={entry.id}><div><strong>{entry.foodName}</strong><span>{entry.meal} · {formatNumber(entry.quantityGrams)} g</span></div><div><strong>{formatNumber(entry.nutrition.caloriesKcal)} kcal</strong><span>P {formatNumber(entry.nutrition.proteinG)} · C {formatNumber(entry.nutrition.carbohydratesG)} · F {formatNumber(entry.nutrition.fatG)} g</span></div></article>)}</div></section>
}

function formatNumber(value: number): string { return new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format(value) }
