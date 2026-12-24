/**
 * Declarative E2E suite config (Mode B) — the committed, CI-run tests.
 * Copy to the PROJECT ROOT. ⊥ confuse with the interactive harness (live-*.mjs = Mode A, ⊥ CI).
 * Full rationale: guarnold-hub/base-proyectos/docs/guides/testing-strategy.md §4 + §6.
 *
 * Deps: @playwright/test (devDependency) + `npx playwright install chromium`.
 * Specs live in e2e/*.spec.ts. The Mode-A harness files (live-*.mjs) are NOT picked up (testMatch).
 */
import { defineConfig, devices } from '@playwright/test'
import { urlDev } from './puerto-dev'

// El puerto sale de `puerto-dev.ts`, que es la unica fuente (AGENTS §Dev commands). Override: APP_URL.
// ⚠️ ⊥ hardcodear el puerto acá: si `vite.config.ts` lo lee del `.env` y esto ⊥, poner
// `VITE_DEV_PORT` mueve el dev server y deja a Playwright esperando el puerto viejo — un
// timeout esperando un server que SI esta arriba. Una sola fuente: `puerto-dev.ts`.
const APP_URL = process.env.APP_URL ?? urlDev()

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts', // live-browser.mjs / live-step.mjs are NOT specs
  fullyParallel: false, // serial: all specs share ONE ephemeral DB (see testing-strategy.md §2)
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: APP_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    // Seeded auth reused across specs — populated by a global setup that logs in once.
    // [FILL PER PROJECT] create e2e/global-setup.ts that signs in a seeded user & saves state here.
    storageState: 'e2e/.auth/state.json',
  },
  // globalSetup: "./e2e/global-setup.ts", // ← uncomment once created
  webServer: {
    command: 'npm run dev',
    url: APP_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
