import { test, expect } from '@playwright/test'
import { apagarPreview } from './servidor'

/**
 * Lo que hasta hoy era fe: que la app "es PWA" porque tiene los archivos.
 *
 * Estos 3 tests son las 3 afirmaciones que el repo hacía sin medir — se registra, anda sin red, es
 * instalable. Corren contra `vite preview` (build real): ver `playwright.pwa.config.ts` para por
 * qué ⊥ pueden vivir en la suite E2E.
 *
 * 🔴 **El orden importa**: el último apaga el server. ⊥ agregar tests después de ese.
 */

test.describe('PWA', () => {
  test('el service worker se registra y toma control', async ({ page }) => {
    await page.goto('/')

    // ⚠️ `navigator.serviceWorker.ready` ⊥ significa "activado". Resuelve en cuanto HAY un worker
    // activo para el scope, y en ese instante su estado puede ser todavía `activating` — acá pasó:
    // el `activate` de este SW limpia caches viejos y su `waitUntil` sigue corriendo. Leer el
    // estado UNA vez daba `activating` ∴ se espera al estado, ⊥ a la promesa.
    await expect
      .poll(
        () =>
          page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state ?? null),
        { timeout: 15_000, message: 'el service worker ⊥ llegó a estado "activated"' }
      )
      .toBe('activated')

    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)
    expect(scope, 'el SW ⊥ controla la raíz del sitio').toMatch(/\/$/)

    // `clients.claim()` en el `activate` existe para esto: que la PRIMERA carga ya quede
    // controlada, ⊥ la siguiente. Si alguien lo saca, el usuario que entra una vez y se queda sin
    // red en esa misma sesión ⊥ tiene nada cacheado, y este test es el que lo dice.
    await expect
      .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null), {
        timeout: 10_000,
        message: '`clients.claim()` ⊥ tomó control de la primera carga',
      })
      .toBe(true)
  })

  test('el manifest es instalable — según Chrome, ⊥ según nosotros', async ({ page }) => {
    await page.goto('/')

    /**
     * `Page.getAppManifest` devuelve el veredicto del PROPIO Chrome: cómo parseó el manifest y qué
     * errores encontró. Es la diferencia entre verificar la instalabilidad y **reimplementar el
     * spec adentro del test** — que es la forma de copiar el bug al verificador.
     */
    const cdp = await page.context().newCDPSession(page)
    // `critical` viene como NUMERO en el protocolo (⊥ booleano), y los tipos de Playwright lo
    // reflejan. Se castea a `unknown` primero para ⊥ mentirle al compilador sobre la forma.
    const manifest = (await cdp.send('Page.getAppManifest')) as unknown as {
      url?: string
      errors: { message: string; critical: number }[]
      data?: string
    }

    expect(manifest.url, 'Chrome ⊥ encontró ningún manifest enlazado desde el HTML').toBeTruthy()

    const criticos = manifest.errors.filter((e) => e.critical)
    expect(criticos.map((e) => e.message).join(' · '), 'Chrome rechazó el manifest').toBe('')

    // Los campos que deciden si el navegador ofrece instalar. Se afirman aparte del parseo porque
    // un manifest puede parsear PERFECTO y ⊥ ser instalable (sin `icons`, o `display: browser`).
    const datos = JSON.parse(manifest.data ?? '{}') as Record<string, unknown>
    expect(datos.name, 'sin `name` ⊥ hay instalación').toBeTruthy()
    expect(datos.short_name ?? datos.name).toBeTruthy()
    expect(datos.start_url).toBeTruthy()
    expect(['standalone', 'fullscreen', 'minimal-ui']).toContain(datos.display)

    const iconos = (datos.icons ?? []) as { sizes?: string; type?: string }[]
    expect(iconos.length, 'sin iconos el navegador ⊥ ofrece instalar').toBeGreaterThan(0)
    // Un SVG con `sizes: "any"` alcanza (Chrome lo escala); si fueran PNG, harían falta 192 y 512.
    const sirveAlgunIcono = iconos.some(
      (i) => i.sizes === 'any' || (i.sizes ?? '').split(/\s+/).some((s) => parseInt(s, 10) >= 192)
    )
    expect(sirveAlgunIcono, 'ningún icono sirve para instalar (⊥ "any", ⊥ ≥192px)').toBe(true)
  })

  /**
   * 🔴 ÚLTIMO: apaga el preview. ⊥ agregar tests debajo.
   *
   * ## Por qué se apaga el server en vez de usar `context.setOffline()`
   *
   * Porque `setOffline` ⊥ es un corte de red cuando hay un service worker en el medio, y eso ⊥ se
   * deduce: se midió. Con el emulador prendido, un `fetch()` a una ruta inexistente **devolvió 200
   * con el `index.html` del server** — el pedido salió por el SW y llegó igual. Con la red a
   * medias, este test ⊥ puede distinguir "arrancó del cache" de "el SW fue a buscarlo a la red",
   * que es exactamente lo único que tiene que decidir.
   *
   * Se confirmó que la ambigüedad era real: con el server prendido, el mutante que rompe el cache
   * (sacarle `ignoreVary` al `caches.match`) **pasaba igual**. O sea que el test ⊥ protegía nada.
   * Con el server apagado, ese mismo mutante se pone rojo.
   */
  test('la segunda carga funciona SIN red (apaga el server)', async ({ page }) => {
    // Primera carga CON red: es la que llena el cache. Se espera al SW activo antes de apagar,
    // porque apagar antes mediría otra cosa (una app sin SW, que obviamente ⊥ anda sin red).
    await page.goto('/')
    await expect
      .poll(
        () =>
          page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state ?? null),
        { timeout: 15_000 }
      )
      .toBe('activated')
    await page.waitForLoadState('networkidle')

    // ⚠️ UNA sola carga previa, a propósito. Con dos, los chunks los cachea el camino de `fetch`
    // (el SW ya controla) y el test pasaría aunque el `install` ⊥ precargue nada — que es
    // justamente el bug que motivó todo esto: el offline ⊥ funcionaba hasta la TERCERA visita.
    await apagarPreview()

    await page.reload()

    // Sin server, sin sesión y sin Supabase alcanzable, lo que ! seguir apareciendo es el SHELL:
    // el HTML del cache + los chunks + React montando. El `<h1>` del login prueba que la app llegó
    // a RENDERIZAR, ⊥ solo que el HTML se sirvió.
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 })

    // Y de dónde vino cada archivo: `transferSize === 0` con `decodedBodySize > 0` es cuerpo
    // entregado **sin bytes por la red**. Con el server apagado ya ⊥ podría ser de otro lado, pero
    // se afirma igual: es la diferencia entre "renderizó" y "renderizó DESDE EL CACHE".
    const arranque = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter((e) => e.name.includes('/assets/') && e.name.endsWith('.js'))
        .map((e) => {
          const t = e as PerformanceResourceTiming
          return {
            archivo: new URL(t.name).pathname,
            transferidos: t.transferSize,
            cuerpo: t.decodedBodySize,
          }
        })
    )

    expect(arranque.length, '⊥ se cargó ningún JS: la app ⊥ llegó a arrancar').toBeGreaterThan(0)
    for (const a of arranque) {
      expect(a.cuerpo, `${a.archivo} llegó vacío`).toBeGreaterThan(0)
      expect(a.transferidos, `${a.archivo} viajó por la red`).toBe(0)
    }
  })
})
