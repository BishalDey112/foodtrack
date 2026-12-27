import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { requestPwaInstall, type InstallPromptEventLike } from '../services/pwaService'

interface InstallPromptEvent extends Event, InstallPromptEventLike {}
type PwaContextValue = { installPrompt: InstallPromptEvent | null; installed: boolean; needRefresh: boolean; install: () => Promise<void>; update: () => Promise<void> }
const PwaContext = createContext<PwaContextValue | null>(null)

export function PwaProvider({ children }: { children: ReactNode }) {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(false)
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({ immediate: true })

  useEffect(() => {
    const media = window.matchMedia('(display-mode: standalone)')
    const updateInstalled = () => {
      const navigatorStandalone = 'standalone' in window.navigator && Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
      setInstalled(media.matches || navigatorStandalone)
    }
    const onInstallAvailable = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    const onInstalled = () => { setInstalled(true); setInstallPrompt(null) }
    updateInstalled()
    window.addEventListener('beforeinstallprompt', onInstallAvailable)
    window.addEventListener('appinstalled', onInstalled)
    media.addEventListener?.('change', updateInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onInstallAvailable)
      window.removeEventListener('appinstalled', onInstalled)
      media.removeEventListener?.('change', updateInstalled)
    }
  }, [])

  async function install() {
    if (!installPrompt) return
    try { if (await requestPwaInstall(installPrompt)) setInstalled(true) }
    finally { setInstallPrompt(null) }
  }

  const value = useMemo<PwaContextValue>(() => ({ installPrompt, installed, needRefresh, install, update: () => updateServiceWorker(true) }), [installPrompt, installed, needRefresh, updateServiceWorker])
  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>
}

export default function PwaActions() {
  const pwa = useContext(PwaContext)
  if (!pwa) throw new Error('PwaActions must be rendered inside PwaProvider.')
  return <div className="pwa-actions">
    {!pwa.installed && pwa.installPrompt && <button type="button" className="topbar-pwa-button" onClick={() => void pwa.install()} aria-label="Install FoodTrack">Install</button>}
    {pwa.needRefresh && <button type="button" className="topbar-pwa-button topbar-pwa-update" onClick={() => void pwa.update()}><span className="pwa-update-long">Update FoodTrack</span><span className="pwa-update-short">Update</span></button>}
  </div>
}
