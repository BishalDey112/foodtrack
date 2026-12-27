import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth } from './AuthGate'
import { bootstrapCloudSync, enqueueCloudDelete, enqueueCloudUpsert, flushSyncOutbox, keepCloudDataOnThisDevice, mergeLegacyDataIntoCloud, refreshCloudSnapshot } from '../services/sync/syncService'
import type { SyncTable } from '../services/sync/cloudRepository'

type Stage = 'checking' | 'choice' | 'ready' | 'error'
type Delivery = 'synced' | 'syncing' | 'offline'
type SyncContextValue = {
  stage: Stage; delivery: Delivery; busy: boolean; error: string; localCounts: { foods: number; recipes: number; diary: number; workouts: number }
  queueUpsert: (table: SyncTable, clientId: string, values: Record<string, unknown>) => Promise<{ queued: boolean; synced: boolean }>
  queueDelete: (table: SyncTable, clientId: string) => Promise<boolean>
  syncNow: () => Promise<boolean>
  refreshNow: () => Promise<boolean>
}
const SyncContext = createContext<SyncContextValue | null>(null)

function runWithSyncLock<T>(lock: { current: Promise<void> }, task: () => Promise<T>): Promise<T> {
  const previous = lock.current
  let release = () => {}
  lock.current = new Promise<void>((resolve) => { release = resolve })
  return previous.then(task).finally(release)
}

function syncErrorMessage(cause: unknown): string {
  const message = cause instanceof Error ? cause.message : 'Cloud sync is waiting for a connection.'
  if (/jwt expired|invalid jwt|401|not authenticated/i.test(message)) return 'Your sign-in may have expired. Log out and sign in again; queued changes will remain saved for this account.'
  if (/failed to fetch|network|offline|fetch failed/i.test(message) || (typeof navigator !== 'undefined' && !navigator.onLine)) return 'Internet access is required. Changes remain saved in this browser and will retry when connected.'
  return message
}

export function useCloudSync(): SyncContextValue {
  const value = useContext(SyncContext)
  if (!value) throw new Error('useCloudSync must be used inside CloudSyncGate.')
  return value
}

export function useCloudRefreshVersion(): number {
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const onRefresh = () => setVersion((value) => value + 1)
    window.addEventListener('foodtrack:cloud-refresh', onRefresh)
    return () => window.removeEventListener('foodtrack:cloud-refresh', onRefresh)
  }, [])
  return version
}

export default function CloudSyncGate({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id ?? ''
  const [stage, setStage] = useState<Stage>('checking')
  const [delivery, setDelivery] = useState<Delivery>('synced')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [localCounts, setLocalCounts] = useState({ foods: 0, recipes: 0, diary: 0, workouts: 0 })
  const syncLock = useRef<Promise<void>>(Promise.resolve())

  const bootstrap = useCallback(async () => {
    setStage('checking'); setBusy(true); setError('')
    try {
      const result = await bootstrapCloudSync(userId)
      setLocalCounts(result.localCounts)
      setStage(result.needsChoice ? 'choice' : 'ready')
      setDelivery(result.offlineReason ? 'offline' : 'synced')
      setError(result.offlineReason ?? '')
    } catch (cause) {
      setStage('error'); setError(cause instanceof Error ? cause.message : 'Cloud sync could not start.')
    } finally { setBusy(false) }
  }, [userId])

  useEffect(() => { void bootstrap() }, [bootstrap])

  const syncNow = useCallback(async (): Promise<boolean> => {
    if (!userId) return false
    return runWithSyncLock(syncLock, async () => {
      setDelivery('syncing'); setError('')
      try { await flushSyncOutbox(userId); setDelivery('synced'); return true }
      catch (cause) { setDelivery('offline'); setError(syncErrorMessage(cause)); return false }
    })
  }, [userId])

  const refreshNow = useCallback(async (): Promise<boolean> => {
    if (!userId) return false
    return runWithSyncLock(syncLock, async () => {
      setDelivery('syncing'); setError('')
      try { await refreshCloudSnapshot(userId); setDelivery('synced'); return true }
      catch (cause) { setDelivery('offline'); setError(syncErrorMessage(cause)); return false }
    })
  }, [userId])

  useEffect(() => {
    if (stage !== 'ready' || !userId) return
    let live = true
    const refresh = () => { if (live) void refreshNow() }
    const timer = window.setInterval(() => { void refresh() }, 30_000)
    const onOnline = () => { void refresh() }
    const onFocus = () => { void refresh() }
    window.addEventListener('online', onOnline)
    window.addEventListener('focus', onFocus)
    return () => { live = false; window.clearInterval(timer); window.removeEventListener('online', onOnline); window.removeEventListener('focus', onFocus) }
  }, [stage, userId, refreshNow])

  const queueUpsert = useCallback(async (table: SyncTable, clientId: string, values: Record<string, unknown>) => {
    try { await enqueueCloudUpsert(userId, table, clientId, values) }
    catch (cause) { setDelivery('offline'); setError(cause instanceof Error ? cause.message : 'This change could not be queued.'); return { queued: false, synced: false } }
    return { queued: true, synced: await syncNow() }
  }, [syncNow, userId])

  const queueDelete = useCallback(async (table: SyncTable, clientId: string) => {
    try { await enqueueCloudDelete(userId, table, clientId); return true }
    catch (cause) { setDelivery('offline'); setError(cause instanceof Error ? cause.message : 'This delete could not be queued.'); return false }
  }, [userId])

  const value = useMemo(() => ({ stage, delivery, busy, error, localCounts, queueUpsert, queueDelete, syncNow, refreshNow }), [stage, delivery, busy, error, localCounts, queueUpsert, queueDelete, syncNow, refreshNow])

  async function choose(mode: 'merge' | 'cloud') {
    setBusy(true); setError('')
    try {
      if (mode === 'merge') await mergeLegacyDataIntoCloud(userId)
      else await keepCloudDataOnThisDevice(userId)
      setStage('ready'); setDelivery('synced')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The selected sync setup could not be completed. Local data was preserved.')
    } finally { setBusy(false) }
  }

  if (stage === 'checking') return <SyncMessage title="Preparing your cloud data" description="FoodTrack is checking this account and this browser before opening your records." busy />
  if (stage === 'error') return <SyncMessage title="Cloud sync could not start" description={error || 'Check the connection and try again.'} busy={busy} action={<button className="button-primary" type="button" disabled={busy} onClick={() => void bootstrap()}>{busy ? 'Checking…' : 'Retry connection'}</button>} />
  if (stage === 'choice') return <SyncMessage title="Choose how to set up this device" description={`This browser has ${localCounts.foods} custom foods, ${localCounts.recipes} recipes, ${localCounts.diary} diary entries, and ${localCounts.workouts} workouts that are not linked to a cloud account.`} action={<div className="sync-choice-actions"><button className="button-primary" type="button" disabled={busy} onClick={() => void choose('merge')}>{busy ? 'Working…' : 'Merge local records into this account'}</button><button className="button-secondary" type="button" disabled={busy} onClick={() => void choose('cloud')}>Use this account’s cloud records</button><p>Merge keeps both sets and uses stable IDs to make safe retries. Choosing cloud records saves a browser backup first. Local browser records are never removed by this setup.</p>{error && <p role="alert" className="auth-error">{error}</p>}</div>} />
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>
}

function SyncMessage({ title, description, action, busy = false }: { title: string; description: string; action?: ReactNode; busy?: boolean }) {
  return <main className="auth-shell"><section className="auth-card sync-gate-card"><div className="auth-mark">f.</div><p className="auth-eyebrow">FOODTRACK CLOUD SETUP</p><h1>{title}</h1><p>{description}</p>{busy && <div className="auth-loading" />}{action}</section></main>
}
