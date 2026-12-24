import { defineConfig, devices } from '@playwright/test'
import { urlDev } from './puerto-dev'

// E2E contra una app ya levantada. La URL sale de E2E_BASE_URL; por defecto, el puerto de `puerto-dev.ts`.
// Serial (`workers: 1`): los specs comparten una base efímera.
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? urlDev(),
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
