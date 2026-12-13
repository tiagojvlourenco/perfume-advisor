import { defineConfig, devices } from '@playwright/test'

const CI = Boolean(process.env.CI)
const PORTA = 4173

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: CI,
  retries: 0,
  reporter: CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORTA}/perfume-advisor/`,
    trace: 'off',
  },
  webServer: {
    command: `npm run build && npx vite preview --port ${PORTA} --strictPort`,
    url: `http://localhost:${PORTA}/perfume-advisor/`,
    reuseExistingServer: !CI,
    timeout: 180_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    // Dimensões, toque e user agent do iPhone, mas com o Chromium (o WebKit só existe no CI).
    { name: 'iphone', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
    ...(CI ? [{ name: 'webkit', use: { ...devices['Desktop Safari'] } }] : []),
  ],
})
