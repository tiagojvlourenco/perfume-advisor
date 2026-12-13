import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@core': fileURLToPath(new URL('./core', import.meta.url)) },
  },
  test: {
    root: '.',
    include: ['core/**/*.test.ts', 'scripts/**/*.test.ts', 'app/src/**/*.test.{ts,tsx}'],
    environment: 'node',
    setupFiles: ['./app/src/testes/preparar.ts'],
  },
})
