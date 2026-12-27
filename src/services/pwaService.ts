export interface InstallPromptEventLike {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export type ServiceWorkerUpdateRegistration = Pick<ServiceWorkerRegistration, 'update'>

export function monitorServiceWorkerUpdates(
  registration: ServiceWorkerUpdateRegistration,
  browserWindow: Pick<Window, 'addEventListener' | 'removeEventListener' | 'setInterval' | 'clearInterval'>,
  browserDocument: Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'>,
  intervalMs = 15 * 60 * 1000,
): () => void {
  const checkForUpdate = () => {
    if (browserDocument.visibilityState === 'visible') void registration.update().catch(() => undefined)
  }
  browserWindow.addEventListener('focus', checkForUpdate)
  browserWindow.addEventListener('online', checkForUpdate)
  browserDocument.addEventListener('visibilitychange', checkForUpdate)
  const interval = browserWindow.setInterval(checkForUpdate, intervalMs)
  checkForUpdate()
  return () => {
    browserWindow.removeEventListener('focus', checkForUpdate)
    browserWindow.removeEventListener('online', checkForUpdate)
    browserDocument.removeEventListener('visibilitychange', checkForUpdate)
    browserWindow.clearInterval(interval)
  }
}

export async function requestPwaInstall(event: InstallPromptEventLike): Promise<boolean> {
  await event.prompt()
  return (await event.userChoice).outcome === 'accepted'
}
