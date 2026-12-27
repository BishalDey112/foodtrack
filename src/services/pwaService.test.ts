import { describe, expect, it, vi } from 'vitest'
import { foodTrackManifest } from '../pwaManifest'
import { requestPwaInstall } from './pwaService'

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
})
