import { defineConfig, devices } from '@playwright/test'
// El puerto se resuelve ANTES de importar `servidor` (que lo lee al cargarse). Si `PWA_PUERTO` ya
// viene definido (por el entorno o por un worker que recarga esta config) se respeta.
if (!process.env.PWA_PUERTO) {
  const { puertoLibre, PUERTO_BASE } = await import('./tests/pwa/puerto')
  process.env.PWA_PUERTO = String(await puertoLibre(PUERTO_BASE))
}
const { BASE } = await import('./tests/pwa/servidor')

/**
 * Proyecto APARTE para la PWA, y ⊥ un spec más en `tests/e2e/`.
 *
 * ## Por qué ⊥ puede vivir en la suite E2E
 *
 * La suite E2E corre contra `npm run dev`, y el registro del service worker está guardado tras
 * `import.meta.env.PROD` (`src/main.tsx`) ∴ **en E2E el SW nunca se registra**. Eso ⊥ es un bug del
 * E2E: es correcto que el dev server ⊥ tenga un SW cacheando encima del HMR. Pero significa que
 * hasta hoy **nada ejercitaba el camino offline**, y el repo igual decía que la app es PWA.
 *
 * ## Por qué ⊥ usa `webServer`
 *
 * El build y el `vite preview` los maneja `tests/pwa/global-setup.ts`, para que el test de offline
 * pueda **apagar el server**. Playwright ⊥ expone el proceso de su `webServer`, y el
 * `context.setOffline()` ⊥ alcanza: medido, corta los subrecursos del documento pero un `fetch()`
 * que sale por el service worker igual llega al server. Ver `tests/pwa/servidor.ts`.
 */
export default defineConfig({
  testDir: './tests/pwa',
  globalSetup: './tests/pwa/global-setup.ts',
  globalTeardown: './tests/pwa/global-teardown.ts',

  // Sin `storageState`: la PWA se verifica SIN sesión. El SW se registra en `main.tsx`, antes de
  // que exista cualquier ruta ∴ meter login acá sería sumar una dependencia que ⊥ hace falta, y
  // con ella la posibilidad de que estos tests se pongan rojos por un problema de auth.
  // La excepción es `offline-con-sesion.test.ts` (#381): loguea en su propio `beforeAll`, porque
  // lo que mide (el chunk autenticado sin red) solo existe con sesión.
  //
  // 🔴 SERIAL y en orden de archivo: el último test **apaga el preview**. Con paralelismo, los
  // otros dos se quedarían sin server a mitad de camino.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,

  // 0 reintentos, también en CI. Un reintento acá TAPA lo que se quiere medir: si el SW toma
  // control recién en la segunda carga, eso ⊥ es flake, es el comportamiento. Y el reintento del
  // test de offline correría con el server ya apagado.
  retries: 0,
  reporter: 'html',
  use: {
    baseURL: BASE,
    // Los E2E buscan textos en castellano y la app detecta el idioma del navegador (#2026-0242):
    // sin fijarlo, un Chromium en inglés renderiza todo en inglés.
    locale: 'es-AR',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
