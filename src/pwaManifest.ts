import type { ManifestOptions } from 'vite-plugin-pwa'

export const foodTrackManifest: Partial<ManifestOptions> = {
  id: '/', name: 'FoodTrack', short_name: 'FoodTrack',
  description: 'A personal food and fitness tracking app.',
  start_url: '/', scope: '/', display: 'standalone', orientation: 'any',
  theme_color: '#f7f8f5', background_color: '#f7f8f5',
  icons: [
    { src: '/foodtrack-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    { src: '/foodtrack-maskable.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
  ],
}
