import { useEffect, useState, type ReactNode } from 'react'
import FoodDatabase from './pages/FoodDatabase'
import FoodDiary from './pages/FoodDiary'
import MyFoods from './pages/MyFoods'
import RecipeBuilder from './pages/RecipeBuilder'
import Workouts from './pages/Workouts'
import History from './pages/History'
import Settings from './pages/Settings'
import { addFoodToDiary, getDiaryEntries, getLocalDateKey, summarizeDiary } from './services/diaryService'
import { loadWorkouts, summarizeWorkouts } from './services/workoutService'
import type { FoodDiaryEntry, MealType } from './types/diary'
import type { Food } from './types/food'
import type { WorkoutEntry } from './types/workout'
import { useAuth } from './components/AuthGate'
import { formatDisplayDate, loadPreferences, type AppPreferences } from './services/preferencesService'
import { useCloudSync } from './components/CloudSyncGate'
import { diaryEntryToCloud } from './services/sync/mappers'
import { useTheme } from './components/ThemeProvider'
import PwaActions from './components/PwaActions'
import CommunityAnnouncementBanner from './components/CommunityAnnouncementBanner'
import CommunityFeed from './pages/CommunityFeed'

type IconName = 'grid' | 'book' | 'plus' | 'activity' | 'clock' | 'leaf' | 'settings' | 'sun' | 'moon' | 'spark' | 'plate' | 'chart' | 'dumbbell' | 'arrow' | 'lock' | 'community'

function Icon({ name, size = 20, className = '' }: { name: IconName; size?: number; className?: string }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const, className }
  const paths: Record<IconName, ReactNode> = {
    grid: <><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><rect x="13.5" y="13.5" width="7" height="7" rx="2" /></>,
    book: <><path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h13v17H7a2.5 2.5 0 0 1-2.5-2.5z" /><path d="M4.5 5.5v12M8 7h8M8 10h6" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    activity: <><path d="M3 12h4l3-7 4 14 3-7h4" /></>,
    clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3.5 2" /></>,
    leaf: <><path d="M20 4c-8 0-13 3.5-13 9a6 6 0 0 0 6 6c5.5 0 7-7 7-15Z" /><path d="M4 21c2-5 6-8 11-10" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1a1.8 1.8 0 1 1-2.5 2.5l-.1-.1a1.8 1.8 0 0 0-3.1 1.3v.2a1.8 1.8 0 1 1-3.6 0v-.2A1.8 1.8 0 0 0 7.1 17l-.1.1a1.8 1.8 0 1 1-2.5-2.5l.1-.1a1.8 1.8 0 0 0-1.3-3.1h-.2a1.8 1.8 0 1 1 0-3.6h.2A1.8 1.8 0 0 0 4.6 5l-.1-.1A1.8 1.8 0 1 1 7 2.4l.1.1a1.8 1.8 0 0 0 3.1-1.3V1a1.8 1.8 0 1 1 3.6 0v.2a1.8 1.8 0 0 0 3.1 1.3l.1-.1a1.8 1.8 0 1 1 2.5 2.5l-.1.1a1.8 1.8 0 0 0 1.3 3.1h.2a1.8 1.8 0 1 1 0 3.6h-.2a1.8 1.8 0 0 0-1.3 3.1Z" transform="translate(-1 1) scale(.92)" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
    moon: <><path d="M19.5 15.3A8.4 8.4 0 0 1 8.7 4.5 8.5 8.5 0 1 0 19.5 15.3Z" /></>,
    spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" /></>,
    plate: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="5.5" /><path d="M3.5 3.5v6m-2-6v3m4-3v3m-2 3v11m16-17c-2 2-2 5-2 7h3V3.5Z" /></>,
    chart: <><path d="M4 19V5m0 14h16" /><path d="m7 15 3-4 3 2 5-6" /><path d="M15 7h3v3" /></>,
    dumbbell: <><path d="M6 9v6m12-6v6M3.5 10v4m17-4v4M6 12h12" /></>,
    arrow: <><path d="M5 12h14m-6-6 6 6-6 6" /></>,
    lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
    community: <><path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20" /><circle cx="10" cy="7" r="3.5" /><path d="M17 11a3 3 0 0 0 0-6m3 15v-1.5a3.5 3.5 0 0 0-2.5-3.35" /></>,
  }
  return <svg {...common}>{paths[name]}</svg>
}

type AppPage = 'Dashboard' | 'Add food' | 'Food database' | 'Food diary' | 'My Foods' | 'Recipe Builder' | 'Workouts' | 'History' | 'Settings' | 'Community Feed'
const sections: { label: string; icon: IconName; page?: AppPage }[] = [
  { label: 'Dashboard', icon: 'grid', page: 'Dashboard' },
  { label: 'Food diary', icon: 'book', page: 'Food diary' },
  { label: 'Add food', icon: 'plus', page: 'Add food' },
  { label: 'Workouts', icon: 'activity', page: 'Workouts' },
  { label: 'History', icon: 'clock', page: 'History' },
  { label: 'Food database', icon: 'leaf', page: 'Food database' },
  { label: 'My Foods', icon: 'plate', page: 'My Foods' },
  { label: 'Recipe Builder', icon: 'spark', page: 'Recipe Builder' },
  { label: 'Settings', icon: 'settings', page: 'Settings' },
  { label: 'Community Feed', icon: 'community', page: 'Community Feed' },
]

function Brand() {
  return (
    <div className="flex items-center gap-3 px-2">
      <div className="brand-mark"><Icon name="leaf" size={21} /></div>
      <span className="text-[19px] font-semibold tracking-[-0.04em] text-ink">foodtrack<span className="text-sage">.</span></span>
    </div>
  )
}

function Navigation({ mobile = false, activePage, onNavigate }: { mobile?: boolean; activePage: AppPage; onNavigate: (page: AppPage) => void }) {
  return (
    <nav aria-label="Main navigation" className={mobile ? 'mobile-navigation' : 'space-y-1'}>
      {sections.map((section) => (
        section.page ? (
          <button key={section.label} type="button" aria-current={activePage === section.page ? 'page' : undefined} onClick={() => onNavigate(section.page!)} className={`nav-item w-full text-left ${activePage === section.page ? 'nav-item-active' : 'nav-item-upcoming'}`}>
            <Icon name={section.icon} size={19} /><span>{section.label}</span>
          </button>
        ) : (
          <div key={section.label} aria-disabled="true" title="Planned for a later development phase" className="nav-item nav-item-upcoming">
            <Icon name={section.icon} size={19} /><span>{section.label}</span><Icon name="lock" size={13} className="ml-auto opacity-40" />
          </div>
        )
      ))}
    </nav>
  )
}

function Sidebar({ activePage, onNavigate }: { activePage: AppPage; onNavigate: (page: AppPage) => void }) {
  return (
    <aside className="sidebar">
      <Brand />
      <div className="mt-12">
        <p className="nav-caption">YOUR SPACE</p>
        <Navigation activePage={activePage} onNavigate={onNavigate} />
      </div>
      <div className="sidebar-note">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/70 text-sage"><Icon name="spark" size={18} /></div>
        <p className="mt-3 text-sm font-medium text-ink">Small steps, more insight.</p>
        <p className="mt-1 text-xs leading-5 text-muted">Your tracking tools are taking shape, one thoughtful step at a time.</p>
      </div>
      <div className="sidebar-footer"><span className="status-dot" /> Personal space</div>
    </aside>
  )
}

function EmptyMetric({ icon, title, unit, tint, value, isEmpty }: { icon: IconName; title: string; unit: string; tint: string; value: number; isEmpty: boolean }) {
  return (
    <article className="metric-card">
      <div className="flex items-start justify-between">
        <span className={`metric-icon ${tint}`}><Icon name={icon} size={19} /></span>
        <span className="metric-unit">{unit}</span>
      </div>
      <h3 className="mt-5 text-[14px] font-medium text-muted">{title}</h3>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="text-[30px] font-semibold tracking-[-0.055em] text-ink">{isEmpty ? '—' : formatNumber(value)}</span>
        <span className="text-xs text-muted">{isEmpty ? 'No foods logged' : 'today'}</span>
      </div>
    </article>
  )
}

function EmptyPanel({ icon, title, description }: { icon: IconName; title: string; description: string }) {
  return (
    <div className="flex min-h-[190px] flex-col items-center justify-center px-5 py-8 text-center">
      <div className="empty-icon"><Icon name={icon} size={21} /></div>
      <h3 className="mt-4 text-sm font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-[290px] text-xs leading-5 text-muted">{description}</p>
    </div>
  )
}

function Dashboard({ today, todayKey, entries, workouts, onOpenDiary, onOpenWorkouts, onOpenCommunity }: { today: string; todayKey: string; entries: FoodDiaryEntry[]; workouts: WorkoutEntry[]; onOpenDiary: () => void; onOpenWorkouts: () => void; onOpenCommunity: () => void }) {
  const summary = summarizeDiary(entries)
  const isEmpty = entries.length === 0
  const todayWorkouts = workouts.filter((workout) => workout.date === todayKey)
  const todayActivity = summarizeWorkouts(todayWorkouts, todayKey)
  const weeklyActivity = summarizeWorkouts(workouts, todayKey)
  return (
    <>
          <CommunityAnnouncementBanner onOpenFeed={onOpenCommunity} />
          <section className="page-heading">
            <div>
              <p className="eyebrow">YOUR DAILY OVERVIEW</p>
              <h1 className="mt-2 text-[32px] font-semibold leading-tight tracking-[-0.055em] text-ink sm:text-[38px]">A little more in tune.</h1>
              <p className="mt-2 text-sm leading-6 text-muted">A calm space to notice what nourishes and moves you.</p>
            </div>
            <div className="date-pill"><Icon name="clock" size={15} />{today}</div>
          </section>

          <section aria-labelledby="nutrition-title" className="mt-8">
            <div className="section-heading">
              <div><h2 id="nutrition-title" className="text-base font-semibold tracking-[-0.02em] text-ink">Nutrition at a glance</h2><p className="mt-1 text-xs text-muted">{summary.foodCount} {summary.foodCount === 1 ? 'food' : 'foods'} logged today</p></div>
              <span className="estimate-label"><span className="estimate-dot" />ESTIMATES</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
              <EmptyMetric icon="sun" title="Energy" unit="KCAL" tint="metric-sand" value={summary.caloriesKcal} isEmpty={isEmpty} />
              <EmptyMetric icon="spark" title="Protein" unit="GRAMS" tint="metric-lilac" value={summary.proteinG} isEmpty={isEmpty} />
              <EmptyMetric icon="chart" title="Carbohydrates" unit="GRAMS" tint="metric-peach" value={summary.carbohydratesG} isEmpty={isEmpty} />
              <EmptyMetric icon="leaf" title="Fat" unit="GRAMS" tint="metric-green" value={summary.fatG} isEmpty={isEmpty} />
            </div>
          </section>

          <div className="mt-6 grid gap-4 xl:grid-cols-[1.45fr_1fr]">
            <section className="panel" aria-labelledby="diary-title">
              <div className="panel-heading"><div><h2 id="diary-title" className="text-base font-semibold tracking-[-0.02em] text-ink">Today’s food diary</h2><p className="mt-1 text-xs text-muted">{summary.foodCount} {summary.foodCount === 1 ? 'food' : 'foods'} across four meals</p></div><button type="button" className="button-secondary dashboard-diary-link" onClick={onOpenDiary}>Open diary →</button></div>
              {isEmpty ? <EmptyPanel icon="plate" title="Your diary is ready for its first entry" description="Choose a food from the database, calculate your portion, and add it to a meal." /> : <div className="dashboard-meal-list">{(['Breakfast', 'Lunch', 'Snacks', 'Dinner'] as const).map((meal) => {
                const mealEntries = entries.filter((entry) => entry.meal === meal)
                return <div className="dashboard-meal-row" key={meal}><span>{meal}</span><span>{mealEntries.length} {mealEntries.length === 1 ? 'food' : 'foods'}</span><strong>{formatNumber(summary.mealCalories[meal])} kcal</strong></div>
              })}</div>}
            </section>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
              <section className="panel" aria-labelledby="activity-title">
                <div className="panel-heading"><div><h2 id="activity-title" className="text-base font-semibold tracking-[-0.02em] text-ink">Movement</h2><p className="mt-1 text-xs text-muted">{todayActivity.sessionCount} {todayActivity.sessionCount === 1 ? 'session' : 'sessions'} · {formatNumber(todayActivity.totalMinutes)} minutes today</p></div><span className="activity-symbol"><Icon name="activity" size={18} /></span></div>
                {todayWorkouts.length === 0 ? <div className="dashboard-activity-empty"><EmptyPanel icon="dumbbell" title="No activity logged today" description="Record a walk, practice, or workout whenever you want to remember it." /><button type="button" className="button-secondary" onClick={onOpenWorkouts}>Open workouts →</button></div> : <div className="dashboard-workout-list">{todayWorkouts.slice(0, 3).map((workout) => <div className="dashboard-workout-row" key={workout.id}><span className="dashboard-workout-mark"><Icon name="activity" size={15} /></span><div><strong>{workout.name}</strong><small>{workout.category}</small></div><b>{formatNumber(workout.durationMinutes)} min</b></div>)}<button type="button" className="button-secondary dashboard-workouts-link" onClick={onOpenWorkouts}>View workout history →</button></div>}
              </section>
              <section className="panel" aria-labelledby="week-title">
                <div className="panel-heading"><div><h2 id="week-title" className="text-base font-semibold tracking-[-0.02em] text-ink">Weekly activity</h2><p className="mt-1 text-xs text-muted">Recorded minutes · last 7 days</p></div><span className="activity-symbol activity-symbol-soft"><Icon name="chart" size={18} /></span></div>
                {weeklyActivity.sessionCount === 0 ? <EmptyPanel icon="chart" title="Your week, in time" description="Weekly activity appears after you record a workout." /> : <div className="dashboard-weekly-bars">{weeklyActivity.week.map((day) => <div key={day.date} title={`${day.totalMinutes} minutes`}><span className="dashboard-weekly-track"><i style={{ height: `${Math.max(day.totalMinutes > 0 ? 7 : 0, (day.totalMinutes / Math.max(...weeklyActivity.week.map((item) => item.totalMinutes), 1)) * 100)}%` }} /></span><small>{day.dayLabel}</small></div>)}</div>}
              </section>
            </div>
          </div>

          <footer className="dashboard-footer"><Icon name="leaf" size={15} /><span>Nutrition values are estimates. Recipes and preparation methods can change them.</span></footer>
    </>
  )
}

function App() {
  const auth = useAuth()
  const cloudSync = useCloudSync()
  const theme = useTheme()
  const [activePage, setActivePage] = useState<AppPage>('Dashboard')
  const todayKey = getLocalDateKey(new Date())
  const [preferences, setPreferences] = useState<AppPreferences>(loadPreferences)
  const today = formatDisplayDate(todayKey, preferences.dateFormat)
  const [todayEntries, setTodayEntries] = useState<FoodDiaryEntry[]>(() => getDiaryEntries(getLocalDateKey(new Date())))
  const [workouts, setWorkouts] = useState<WorkoutEntry[]>(loadWorkouts)

  useEffect(() => {
    const refreshLocalViews = () => {
      setTodayEntries(getDiaryEntries(todayKey))
      setWorkouts(loadWorkouts())
    }
    window.addEventListener('foodtrack:cloud-refresh', refreshLocalViews)
    return () => window.removeEventListener('foodtrack:cloud-refresh', refreshLocalViews)
  }, [todayKey])

  async function handleAddToDiary(food: Food, meal: MealType, quantityGrams: number, date: string): Promise<void> {
    const entry = addFoodToDiary(food, meal, quantityGrams, date)
    if (date === todayKey) setTodayEntries(getDiaryEntries(todayKey))
    await cloudSync.queueUpsert('diary_entries', entry.id, diaryEntryToCloud(entry))
  }

  return (
    <div className="app-shell">
      <Sidebar activePage={activePage} onNavigate={setActivePage} />
      <div className="main-column">
        <header className="topbar">
          <div className="flex min-w-0 items-center gap-3">
            <div className="mobile-brand"><Brand /></div>
            <div className="hidden sm:block"><span className="text-xs font-medium text-muted">Your personal wellness journal</span></div>
          </div>
          <div className="topbar-account"><span className="topbar-user-email" title={auth.user?.email}>{auth.user?.email}</span><PwaActions /><button type="button" className="topbar-theme-toggle" onClick={theme.toggleTheme} aria-label={`Switch to ${theme.theme === 'light' ? 'dark' : 'light'} mode`} title={`Switch to ${theme.theme === 'light' ? 'dark' : 'light'} mode`}><Icon name={theme.theme === 'light' ? 'moon' : 'sun'} size={17} /><span>{theme.theme === 'light' ? 'Dark' : 'Light'}</span></button><button type="button" className="topbar-logout" onClick={() => void auth.logout()} aria-label="Log out">Log out</button><span className="topbar-date"><span className="date-icon"><Icon name="sun" size={17} /></span>{today}</span></div>
        </header>

        {cloudSync.delivery !== 'synced' && <div className={`sync-banner ${cloudSync.delivery === 'offline' ? 'sync-banner-offline' : ''}`} role="status"><span>{cloudSync.delivery === 'syncing' ? 'Syncing your changes…' : `Cloud sync is pending. Your changes remain saved on this device.${cloudSync.error ? ` ${cloudSync.error}` : ''}`}</span>{cloudSync.delivery === 'offline' && <button type="button" className="sync-retry-button" onClick={() => void cloudSync.refreshNow()}>Retry sync</button>}</div>}

        <main className="dashboard-main">
          <div className="mobile-nav-wrap"><Navigation mobile activePage={activePage} onNavigate={setActivePage} /></div>
          {activePage === 'Dashboard' ? <Dashboard today={today} todayKey={todayKey} entries={todayEntries} workouts={workouts} onOpenDiary={() => setActivePage('Food diary')} onOpenWorkouts={() => setActivePage('Workouts')} onOpenCommunity={() => setActivePage('Community Feed')} />
            : activePage === 'Food database' ? <FoodDatabase onAddToDiary={handleAddToDiary} />
              : activePage === 'Add food' ? <FoodDatabase title="Add food" onAddToDiary={handleAddToDiary} />
              : activePage === 'Food diary' ? <FoodDiary onTodayEntriesChange={setTodayEntries} />
                : activePage === 'My Foods' ? <MyFoods />
                  : activePage === 'Recipe Builder' ? <RecipeBuilder />
                    : activePage === 'Workouts' ? <Workouts entries={workouts} onEntriesChange={setWorkouts} />
                      : activePage === 'History' ? <History workouts={workouts} />
                        : activePage === 'Community Feed' ? <CommunityFeed />
                          : <Settings user={auth.user!} onLogout={auth.logout} onPreferencesChange={setPreferences} theme={theme.theme} onThemeChange={theme.setTheme} />}
        </main>
      </div>
    </div>
  )
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format(value)
}

export default App
