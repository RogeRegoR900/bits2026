import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { execSync } from 'node:child_process'

// Versió visible a Ajustos: data de publicació i commit.
const sha = (process.env.GITHUB_SHA ?? (() => { try { return execSync('git rev-parse HEAD').toString() } catch { return 'dev' } })()).trim().slice(0, 7)
const when = new Date().toLocaleString('ca-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })

export default defineConfig({
  server: { host: true }, // accessible des del mòbil a la mateixa wifi
  define: { __APP_BUILD__: JSON.stringify(`${when} · ${sha}`) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'sun.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Clariana',
        short_name: 'Clariana',
        description: "Anticipa com et trobaràs, entén què t'afecta i fes visible el cost real de l'esclerosi múltiple.",
        lang: 'ca',
        theme_color: '#ffffff',
        background_color: '#F3F7F2',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        importScripts: ['notify-sw.js'], // en tocar un avís, s'obre l'app
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/(api|archive-api)\.open-meteo\.com\//,
            handler: 'NetworkFirst',
            options: { cacheName: 'meteo', expiration: { maxAgeSeconds: 60 * 60 * 24 } },
          },
        ],
      },
    }),
  ],
})
