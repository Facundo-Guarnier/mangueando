/**
 * Runs one step against the browser ALREADY OPEN via `live-browser.mjs`.
 *
 *   node e2e/live-step.mjs [shot.png] <<'JS'
 *   await page.getByRole("button", { name: "..." }).click();
 *   JS
 *
 * The step's code enters via stdin & runs with `page`, `ctx`, `expect` in scope.
 * Full recipe + traps: guarnold-hub/base-proyectos/docs/guides/browser-exploration-harness.md.
 *
 * ! Does NOT call `browser.close()`: over a CDP connection that can close the user's browser.
 * Ends with `process.exit` to drop the socket, leaving the window intact.
 */
import { chromium, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

const code = readFileSync(0, 'utf8')
const shotPath = process.argv[2] ?? null
const CDP_PORT = process.env.CDP_PORT ?? '9222'

const browser = await chromium.connectOverCDP(`http://127.0.0.1:${CDP_PORT}`)
const ctx = browser.contexts()[0]
const page = ctx.pages().find((p) => !p.isClosed()) ?? (await ctx.newPage())

// Everything the app logs during the step: React errors surface HERE, not in the screenshot.
// A component that explodes leaves a blank screen with no other explanation.
const log = []
page.on('console', (m) => log.push(`[${m.type()}] ${m.text()}`))
page.on('pageerror', (e) => log.push(`[pageerror] ${e.message}`))

let failure = null
try {
  const step = new Function('page', 'ctx', 'expect', `return (async () => {${code}})()`)
  await step(page, ctx, expect)
} catch (e) {
  failure = e
}

if (shotPath) {
  try {
    await page.screenshot({ path: shotPath })
  } catch (e) {
    console.log(`(could not capture: ${e.message})`)
  }
}

console.log(`\n--- URL: ${page.url()}`)
if (log.length) console.log(`--- CONSOLE:\n${log.slice(-25).join('\n')}`)
if (failure) {
  console.log(`--- FAILURE: ${failure.message}`)
  process.exit(1)
}
process.exit(0)
