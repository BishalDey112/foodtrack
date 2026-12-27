import { useMemo, useState, type FormEvent } from 'react'
import { workoutCategories, type NewWorkout, type WorkoutCategory, type WorkoutEntry, type WorkoutPeriod } from '../types/workout'
import { createWorkout, deleteWorkout, filterWorkouts, loadWorkouts, summarizeWorkouts, updateWorkout } from '../services/workoutService'
import { getLocalDateKey } from '../services/diaryService'
import { formatDisplayDate } from '../services/preferencesService'
import { useCloudRefreshVersion, useCloudSync } from '../components/CloudSyncGate'
import { workoutToCloud } from '../services/sync/mappers'

type WorkoutsProps = { entries: WorkoutEntry[]; onEntriesChange: (entries: WorkoutEntry[]) => void }
const periods: WorkoutPeriod[] = ['Today', 'Last 7 days', 'Last 30 days', 'All time']

export default function Workouts({ entries, onEntriesChange }: WorkoutsProps) {
  useCloudRefreshVersion()
  const cloudSync = useCloudSync()
  const [period, setPeriod] = useState<WorkoutPeriod>('Last 30 days')
  const [category, setCategory] = useState<WorkoutCategory | 'All categories'>('All categories')
  const [editing, setEditing] = useState<WorkoutEntry | null>(null)
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const summary = useMemo(() => summarizeWorkouts(entries), [entries])
  const filtered = useMemo(() => filterWorkouts(entries, period, category), [entries, period, category])

  async function save(input: NewWorkout): Promise<string | null> {
    try {
      const saved = editing ? updateWorkout(editing.id, input) : createWorkout(input)
      onEntriesChange(loadWorkouts())
      await cloudSync.queueUpsert('workouts', saved.id, workoutToCloud(saved))
      setNotice(editing ? 'Workout updated.' : 'Workout saved.')
      setError('')
      setEditing(null)
      setAdding(false)
      return null
    } catch (cause) {
      return cause instanceof Error ? cause.message : 'Workout could not be saved.'
    }
  }

  async function remove(workout: WorkoutEntry) {
    if (!window.confirm(`Delete “${workout.name}” from workout history?`)) return
    try {
      if (!await cloudSync.queueDelete('workouts', workout.id)) throw new Error('The delete could not be queued, so the local workout was kept.')
      onEntriesChange(deleteWorkout(workout.id))
      await cloudSync.syncNow()
      setNotice('Workout deleted.')
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Workout could not be deleted.')
    }
  }

  return <>
    <section className="page-heading workout-page-heading"><div><p className="eyebrow">YOUR ACTIVITY LOG</p><h1 className="mt-2 text-[32px] font-semibold leading-tight tracking-[-0.055em] text-ink sm:text-[38px]">Workouts</h1><p className="mt-2 max-w-xl text-sm leading-6 text-muted">Record movement as it fits your day. Your history is here to observe, not prescribe.</p></div><button type="button" className="button-primary" onClick={() => { setAdding(true); setNotice('') }}>+ Log a workout</button></section>
    {notice && <p className="workout-notice" role="status">{notice}</p>}{error && <p className="diary-action-error" role="alert">{error}</p>}

    <section className="workout-summary-grid" aria-label="Activity summary">
      <WorkoutStat label="Sessions" value={summary.sessionCount} suffix="recorded" />
      <WorkoutStat label="Activity time" value={summary.totalMinutes} suffix="minutes" />
      <WorkoutStat label="Total hours" value={formatAmount(summary.totalHours)} suffix="hours" />
      <WorkoutStat label="Active days" value={summary.activeDays} suffix="days with entries" />
    </section>

    <div className="workout-overview-grid">
      <section className="workout-panel" aria-labelledby="week-summary-title">
        <div className="workout-panel-heading"><div><h2 id="week-summary-title">Weekly activity</h2><p>Minutes recorded each day · last 7 days</p></div><span className="activity-symbol"><ActivityIcon /></span></div>
        {summary.sessionCount === 0 ? <div className="workout-summary-empty">Weekly activity will appear here after you log a workout.</div> : <div className="weekly-activity-chart" role="img" aria-label={summary.week.map((day) => `${day.dayLabel}: ${day.totalMinutes} minutes`).join(', ')}>{summary.week.map((day) => <div className="weekly-activity-day" key={day.date}><span className="weekly-bar-value">{day.totalMinutes > 0 ? day.totalMinutes : ''}</span><div className="weekly-bar-track"><span style={{ height: `${Math.max(day.totalMinutes > 0 ? 8 : 0, (day.totalMinutes / Math.max(...summary.week.map((item) => item.totalMinutes), 1)) * 100)}%` }} /></div><span className="weekly-day-label">{day.dayLabel}</span></div>)}</div>}
      </section>
      <section className="workout-panel" aria-labelledby="category-summary-title">
        <div className="workout-panel-heading"><div><h2 id="category-summary-title">By category</h2><p>Total activity minutes across your history</p></div><span className="activity-symbol activity-symbol-soft"><ActivityIcon /></span></div>
        {summary.sessionCount === 0 ? <div className="workout-summary-empty">Category totals will appear after you record activity.</div> : <div className="category-summary-list">{workoutCategories.filter((item) => summary.categoryMinutes[item] > 0).map((item) => <div className="category-summary-row" key={item}><span>{item}</span><strong>{formatAmount(summary.categoryMinutes[item])} min</strong></div>)}</div>}
      </section>
    </div>

    <section className="mt-5" aria-labelledby="workout-history-title">
      <div className="workout-history-heading"><div><h2 id="workout-history-title">Workout history</h2><p>Browse your saved activity entries.</p></div><div className="workout-filters"><label><span className="sr-only">Filter workouts by period</span><select value={period} onChange={(event) => setPeriod(event.currentTarget.value as WorkoutPeriod)}>{periods.map((item) => <option key={item}>{item}</option>)}</select></label><label><span className="sr-only">Filter by workout category</span><select value={category} onChange={(event) => setCategory(event.currentTarget.value as WorkoutCategory | 'All categories')}><option>All categories</option>{workoutCategories.map((item) => <option key={item}>{item}</option>)}</select></label></div></div>
      {filtered.length === 0 ? <div className="panel workout-history-empty"><span className="empty-icon"><ActivityIcon /></span><h3>{entries.length === 0 ? 'Your activity history starts here' : 'No workouts match these filters'}</h3><p>{entries.length === 0 ? 'Log a walk, practice, workout, or any activity you would like to remember.' : 'Try a wider date range or a different category.'}</p>{entries.length === 0 ? <button type="button" className="button-primary mt-4" onClick={() => setAdding(true)}>Log a workout</button> : <button type="button" className="button-secondary mt-4" onClick={() => { setPeriod('All time'); setCategory('All categories') }}>Clear filters</button>}</div> : <div className="workout-history-list">{filtered.map((workout) => <WorkoutRow key={workout.id} workout={workout} onEdit={() => { setEditing(workout); setNotice('') }} onDelete={() => remove(workout)} />)}</div>}
    </section>
    <p className="diary-storage-note">Workout records are stored in this browser only and do not sync between devices.</p>
    {(adding || editing) && <WorkoutForm key={editing?.id ?? 'new-workout'} initialWorkout={editing ?? undefined} onCancel={() => { setAdding(false); setEditing(null) }} onSave={save} />}
  </>
}

function WorkoutStat({ label, value, suffix }: { label: string; value: string | number; suffix: string }) {
  return <article className="workout-stat"><span>{label}</span><strong>{value}</strong><small>{suffix}</small></article>
}

function WorkoutRow({ workout, onEdit, onDelete }: { workout: WorkoutEntry; onEdit: () => void; onDelete: () => void }) {
  return <article className="workout-row"><div className="workout-row-date"><span>{formatDate(workout.date)}</span><small>{workout.category}</small></div><div className="workout-row-main"><h3>{workout.name}</h3><p>{workout.durationMinutes} {workout.durationMinutes === 1 ? 'minute' : 'minutes'}{workout.notes ? ` · ${workout.notes}` : ''}</p></div><div className="workout-row-actions"><button type="button" className="button-secondary" onClick={onEdit}>Edit</button><button type="button" className="remove-entry-button" onClick={onDelete}>Delete</button></div></article>
}

function WorkoutForm({ initialWorkout, onCancel, onSave }: { initialWorkout?: WorkoutEntry; onCancel: () => void; onSave: (workout: NewWorkout) => Promise<string | null> }) {
  const [name, setName] = useState(initialWorkout?.name ?? '')
  const [category, setCategory] = useState<WorkoutCategory>(initialWorkout?.category ?? 'Walking')
  const [duration, setDuration] = useState(String(initialWorkout?.durationMinutes ?? ''))
  const [date, setDate] = useState(initialWorkout?.date ?? getLocalDateKey(new Date()))
  const [notes, setNotes] = useState(initialWorkout?.notes ?? '')
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const durationMinutes = Number(duration)
    if (!name.trim()) { setError('Enter a workout name.'); return }
    if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) { setError('Duration must be greater than zero minutes.'); return }
    if (!date) { setError('Choose a workout date.'); return }
    const saveError = await onSave({ name, category, durationMinutes, date, notes })
    if (saveError) setError(saveError)
  }

  return <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel() }}><section className="custom-dialog workout-dialog" role="dialog" aria-modal="true" aria-labelledby="workout-form-title">
    <div className="panel-heading"><div><p className="eyebrow">ACTIVITY LOG</p><h2 id="workout-form-title" className="mt-1 text-lg font-semibold text-ink">{initialWorkout ? 'Edit workout' : 'Log a workout'}</h2></div><button type="button" className="dialog-close" onClick={onCancel} aria-label="Close workout form">×</button></div>
    <form className="custom-form" onSubmit={submit}>
      <label>Workout name<input value={name} maxLength={100} onChange={(event) => setName(event.currentTarget.value)} placeholder="e.g. Evening walk" required /></label>
      <label>Category<select value={category} onChange={(event) => setCategory(event.currentTarget.value as WorkoutCategory)}>{workoutCategories.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Duration (minutes)<input type="number" inputMode="decimal" min="0.1" step="0.1" value={duration} onChange={(event) => setDuration(event.currentTarget.value)} placeholder="e.g. 35" required /></label>
      <label>Date<input type="date" value={date} onChange={(event) => setDate(event.currentTarget.value)} required /></label>
      <label>Notes <span className="optional-label">optional</span><textarea value={notes} maxLength={500} onChange={(event) => setNotes(event.currentTarget.value)} rows={3} placeholder="Anything you would like to remember" /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="button-secondary" onClick={onCancel}>Cancel</button><button type="submit" className="button-primary">{initialWorkout ? 'Save changes' : 'Save workout'}</button></div>
    </form>
  </section></div>
}

function ActivityIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12h4l3-7 4 14 3-7h4" /></svg>
}

function formatDate(dateKey: string): string {
  return formatDisplayDate(dateKey)
}

function formatAmount(value: number): string {
  return new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format(value)
}
