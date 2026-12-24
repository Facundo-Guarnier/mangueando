/**
 * Boots a HEADED persistent Chromium & leaves it open for manual | agent-assisted inspection.
 *
 *   node e2e/live-browser.mjs        # leaves the window open until you kill it
 *
 * Why it exists: a class of bug appears ONLY by clicking (hover mode, click-outside, focus trap,
 * pointer-events, overlays). jsdom implements neither layout nor `pointer-events`, so an
 * interaction unit test goes GREEN with the app broken. This drives the real app, step by step,
 * via `live-step.mjs`. Full recipe: guarnold-hub/base-proyectos/docs/guides/browser-exploration-harness.md.
 *
 * Two decisions that matter:
 *   1. `launchPersistentContext` w/ a fixed userDataDir → the Supabase session (in localStorage)
 *      SURVIVES a browser restart. Log in ONCE, by hand; every later step reuses it. Nobody
 *      shares a password.
 *   2. `--remote-debugging-port` → each step connects over CDP, operates, and disconnects
 *      WITHOUT closing the browser. The window stays open & a human can watch.
 */
import { chromium } from '@playwright/test'

const PROFILE = process.env.PW_PROFILE ?? './e2e/.live/perfil'

/**
 * El puerto del dev server tiene UNA fuente: `puerto-dev.ts` (`PUERTO_POR_DEFECTO`). Este archivo
 * ⊥ puede importarla: es `.mjs` y lo corre `node` directo ∴ ⊥ resuelve TypeScript.
 *
 * ! por eso el numero de abajo es un ESPEJO, y por eso esto avisa por pantalla que puerto eligio:
 *   si el proyecto movio su puerto y este espejo quedo viejo, el navegador abre en el puerto de
 *   OTRO proyecto —o en nada— y la pantalla en blanco ⊥ dice por que. Un default que adivina mal
 *   en silencio es peor que uno que se planta.
 *
 * Override: `APP_URL` (gana), o `VITE_DEV_PORT` si solo cambio el puerto.
 * ⚠️ `node` ⊥ lee el `.env` solo: estas variables van en el shell, ⊥ en el archivo.
 */
const PUERTO_ESPEJO = '8080' // ← ! coincidir con PUERTO_POR_DEFECTO de puerto-dev.ts
const APP_URL =
  process.env.APP_URL ?? `http://localhost:${process.env.VITE_DEV_PORT ?? PUERTO_ESPEJO}`
console.log(`[live-browser] abriendo ${APP_URL}`)
const CDP_PORT = process.env.CDP_PORT ?? '9222'

const ctx = await chromium.launchPersistentContext(PROFILE, {
  headless: false,
  viewport: null, // use the real window size
  args: [
    `--remote-debugging-port=${CDP_PORT}`,
    '--window-size=1500,950',
    '--window-position=40,40',
  ],
})

const page = ctx.pages()[0] ?? (await ctx.newPage())
await page.goto(APP_URL, { waitUntil: 'domcontentloaded' })

console.log(`READY cdp=http://127.0.0.1:${CDP_PORT} url=${page.url()}`)

// Keep the process alive: if it ends, the browser closes with it.
await new Promise(() => {})
