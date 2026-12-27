import { describe, expect, it, vi } from 'vitest'
import { foodTrackManifest } from '../pwaManifest'
import { monitorServiceWorkerUpdates, requestPwaInstall } from './pwaService'

describe('FoodTrack PWA setup', () => {
  it('defines a valid installable standalone manifest with app icons', () => {
    expect(foodTrackManifest.name).toBe('FoodTrack')
    expect(foodTrackManifest.short_name).toBeTruthy()
    expect(foodTrackManifest.start_url).toBe('/')
    expect(foodTrackManifest.display).toBe('standalone')
    const icons = foodTrackManifest.icons ?? []
    expect(icons.length).toBeGreaterThanOrEqual(1)
    expect(icons.every((icon) => icon.src.startsWith('/') && icon.sizes && icon.type)).toBe(true)
  })

  it('only reports an install as accepted when the browser accepts it', async () => {
    const prompt = vi.fn().mockResolvedValue(undefined)
    await expect(requestPwaInstall({ prompt, userChoice: Promise.resolve({ outcome: 'accepted', platform: 'web' }) })).resolves.toBe(true)
    await expect(requestPwaInstall({ prompt, userChoice: Promise.resolve({ outcome: 'dismissed', platform: 'web' }) })).resolves.toBe(false)
    expect(prompt).toHaveBeenCalledTimes(2)
  })

  it('checks for updates on registration, focus, return to visible, and periodically', () => {
    const windowTarget = new EventTarget() as EventTarget & {
      setInterval: (callback: () => void, delay: number) => number
      clearInterval: (id: number) => void
    }
    let intervalCallback: (() => void) | undefined
    const clearInterval = vi.fn()
    windowTarget.setInterval = vi.fn((callback) => { intervalCallback = callback; return 17 })
    windowTarget.clearInterval = clearInterval

    let visibility: DocumentVisibilityState = 'visible'
    const documentTarget = new EventTarget() as EventTarget & { visibilityState: DocumentVisibilityState }
    Object.defineProperty(documentTarget, 'visibilityState', { get: () => visibility })

    const update = vi.fn().mockResolvedValue(undefined)
    const stop = monitorServiceWorkerUpdates(
      { update },
      windowTarget as unknown as Pick<Window, 'addEventListener' | 'removeEventListener' | 'setInterval' | 'clearInterval'>,
      documentTarget as unknown as Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'>,
      900_000,
    )

    expect(update).toHaveBeenCalledTimes(1)
    expect(windowTarget.setInterval).toHaveBeenCalledWith(expect.any(Function), 900_000)
    windowTarget.dispatchEvent(new Event('focus'))
    expect(update).toHaveBeenCalledTimes(2)
    windowTarget.dispatchEvent(new Event('online'))
    expect(update).toHaveBeenCalledTimes(3)
    visibility = 'hidden'
    documentTarget.dispatchEvent(new Event('visibilitychange'))
    expect(update).toHaveBeenCalledTimes(3)
    visibility = 'visible'
    documentTarget.dispatchEvent(new Event('visibilitychange'))
    expect(update).toHaveBeenCalledTimes(4)
    intervalCallback?.()
    expect(update).toHaveBeenCalledTimes(5)

    stop()
    expect(clearInterval).toHaveBeenCalledWith(17)
    windowTarget.dispatchEvent(new Event('focus'))
    expect(update).toHaveBeenCalledTimes(5)
  })
})
