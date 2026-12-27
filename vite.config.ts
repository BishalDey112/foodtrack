import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { foodTrackManifest } from './src/pwaManifest.ts'

export default defineConfig({
  plugins: [react(), tailwindcss(), VitePWA({
    registerType: 'autoUpdate',
    includeAssets: ['foodtrack-icon.svg', 'foodtrack-maskable.svg'],
    manifest: foodTrackManifest,
    workbox: {
      globPatterns: ['**/*.{html,js,css,svg,ico,png,woff2}'],
      skipWaiting: true,
      clientsClaim: true,
      cleanupOutdatedCaches: true,
      navigateFallback: 'index.html',
      navigateFallbackDenylist: [/^\/(auth|rest|storage|realtime)\/v1\//],
      // Only built app assets are precached; Supabase requests are never runtime-cached.
    },
  })],
})
