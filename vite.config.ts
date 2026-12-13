import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const BASE = '/perfume-advisor/'

export default defineConfig({
  root: 'app',
  base: BASE,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // A app nunca se atualiza sozinha: aparece «Nova versão disponível» e quem decide é o utilizador.
      registerType: 'prompt',
      injectRegister: false,
      // Os ícones já entram pela globPatterns; evita entradas repetidas na pré-cache.
      includeManifestIcons: false,
      manifest: {
        name: 'Perfume Advisor',
        short_name: 'Perfumes',
        description: 'Descoberta, coleção e comparação de preços de perfumes, para uso pessoal.',
        lang: 'pt-PT',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        background_color: '#FAF8F4',
        theme_color: '#FAF8F4',
        icons: [
          { src: 'icones/icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icones/icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icones/icone-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,svg,png}'],
        // Os dados nunca vão para a cache do Service Worker: vivem no IndexedDB, com a data em que foram obtidos.
        // Os ecrãs de arranque só são lidos pelo iOS ao instalar.
        globIgnores: ['dados/**', 'arranque/**'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/\/dados\//],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  resolve: {
    alias: { '@core': fileURLToPath(new URL('./core', import.meta.url)) },
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
})
