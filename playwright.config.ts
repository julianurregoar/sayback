import { defineConfig, devices } from '@playwright/test'

const target = process.env.SAYBACK_E2E_TARGET ?? 'local'
if (target !== 'local' && target !== 'production') {
  throw new Error('SAYBACK_E2E_TARGET must be local or production')
}

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 90_000,
  expect: { timeout: 20_000 },
  workers: 1,
  retries: 0,
  reporter: 'list',
  preserveOutput: 'never',
  use: {
    baseURL: target === 'production' ? 'https://sayback-ten.vercel.app' : 'http://localhost:3003',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
    permissions: [],
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'mobile',
      testMatch: ['**/landing.spec.ts', '**/voice-recovery.spec.ts'],
      use: { ...devices['Pixel 5'] },
    },
  ],
})
