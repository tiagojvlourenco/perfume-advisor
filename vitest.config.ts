import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@core': fileURLToPath(new URL('./core', import.meta.url)),
      // O plugin PWA só cria este módulo no build; nos testes usa-se um substituto.
      'virtual:pwa-register/react': fileURLToPath(new URL('./app/src/testes/pwa-register.ts', import.meta.url)),
    },
  },
  test: {
    root: '.',
    include: ['core/**/*.test.ts', 'scripts/**/*.test.ts', 'app/src/**/*.test.{ts,tsx}', 'recolha/src/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['./app/src/testes/preparar.ts'],
  },
})
