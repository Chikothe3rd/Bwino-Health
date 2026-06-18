import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'mask-icon.svg'],
      manifest: {
        name: 'Bwino Health',
        short_name: 'Bwino',
        description: 'Multilingual AI health companion for Zambia',
        theme_color: '#1d5c3d',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      },
      workbox: {
        runtimeCaching: [
          {
            urlPattern: /.*\/api\/monitoring\/metrics\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'clinical-metrics-cache',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 }, // 1 day
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /.*\/api\/users\/profile/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'user-profile-cache',
              expiration: { maxEntries: 1, maxAgeSeconds: 60 * 60 * 24 * 7 }, // 7 days
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/.*\/api\/health-content\/sync/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'health-knowledge-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^http:\/\/localhost:3000\/api\/health-content\/sync/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'health-knowledge-cache-local',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          }
        ]
      }
    })
  ],
})
