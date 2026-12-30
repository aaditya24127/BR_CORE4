import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  timeout: 65000,
  workers: 1,
  use: {
    channel: process.env.BR_BROWSER || 'chrome',
    baseURL: 'http://127.0.0.1:5188',
    trace: 'retain-on-failure',
    permissions: ['clipboard-read', 'clipboard-write'],
  },
  webServer: {
    command:
      process.env.BR_E2E_PREVIEW === '1'
        ? 'npm run preview -- --port 5188 --strictPort'
        : 'npm run dev -- --port 5188 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:5188',
    env: { BR_TEST_DB: ':memory:', VITE_SUPABASE_URL: '' },
    reuseExistingServer: false,
  },
})
