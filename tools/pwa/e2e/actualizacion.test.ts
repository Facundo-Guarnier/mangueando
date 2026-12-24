import { test, expect } from '@playwright/test'
import { execSync } from 'node:child_process'
import { entornoSupabaseLocal } from './servidor'

/**
 * El test que ⊥ existía: **qué pasa cuando se publica una versión nueva con la app abierta**.
 *
 * Los otros 3 tests de `pwa.test.ts` verifican UNA sola versión — se registra, es instalable, anda
 * sin red. Ninguno hace un segundo build ∴ todo el ciclo de actualización del service worker
 * (`updatefound` → `waiting` → `activated`) estaba fuera de cualquier medición. El agujero ⊥ está
 * en el código del SW: está en la **forma** de la suite, igual que los otros dos bugs que el README
 * de `tools/pwa/` documenta haber encontrado.
 *
 * 🔴 Este archivo **reconstruye `dist/` a mitad de la corrida**. Ordena antes que `pwa.test.ts`
 * (alfabético) a propósito: el último test de aquel **apaga el preview**.
 *
 * Las 2 afirmaciones, en orden de importancia:
 *
 *  1. **La versión nueva se DETECTA.** ⊥ es obvio: el navegador decide que hay actualización
 *     comparando **byte a byte el `sw.js`**, ⊥ el bundle. Un `sw.js` copiado tal cual de `public/`
 *     es idéntico entre builds ∴ se puede desplegar 50 veces y el navegador ⊥ enterarse nunca.
 *  2. **La pestaña abierta ⊥ se pisa.** El SW nuevo queda en `waiting` hasta que la app se lo pide.
 *     Sin esto, el usuario que tiene la app abierta durante un deploy queda con JS viejo bajo un SW
 *     nuevo: el primer `import()` diferido pide un chunk con el hash viejo, que ya ⊥ está en el
 *     servidor → **pantalla en blanco en medio de lo que estaba haciendo**.
 */

/** Le pregunta su versión al SW por `MessageChannel`. `null` = ⊥ contestó (o ⊥ existe). */
async function versionDelSW(page: import('@playwright/test').Page, cual: 'active' | 'waiting') {
  return page.evaluate(async (objetivo) => {
    const reg = await navigator.serviceWorker.getRegistration()
    const sw = objetivo === 'active' ? reg?.active : reg?.waiting
    if (!sw) return null
    return new Promise<string | null>((resolver) => {
      const canal = new MessageChannel()
      canal.port1.onmessage = (e) => resolver(e.data as string)
      // Sin este corte, un SW que ⊥ tiene el handler deja la promesa colgada y el test muere por
      // timeout de Playwright, que ⊥ dice cuál fue el problema.
      setTimeout(() => resolver(null), 3000)
      sw.postMessage({ type: 'VERSION' }, [canal.port2])
    })
  }, cual)
}

async function esperarActivado(page: import('@playwright/test').Page) {
  await expect
    .poll(
      () => page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state ?? null),
      { timeout: 20_000, message: 'el service worker ⊥ llegó a estado "activated"' }
    )
    .toBe('activated')
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null), {
      timeout: 10_000,
      message: 'el SW ⊥ tomó control de la primera carga',
    })
    .toBe(true)
}

test.describe('PWA · actualización', () => {
  test('una versión nueva se anuncia y ⊥ pisa la pestaña abierta', async ({ page }) => {
    test.setTimeout(240_000) // incluye un `vite build` completo

    await page.goto('/')
    await esperarActivado(page)
    const versionA = await versionDelSW(page, 'active')

    // Marca puesta ANTES del deploy: si el SW nuevo toma control de esta pestaña, se prende.
    // `controllerchange` es el evento exacto que dispara `clients.claim()` de un SW que se activó
    // con la pestaña abierta — o sea, el síntoma del bug, ⊥ una aproximación.
    await page.evaluate(() => {
      ;(window as unknown as { cambioDeControlador: boolean }).cambioDeControlador = false
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        ;(window as unknown as { cambioDeControlador: boolean }).cambioDeControlador = true
      })
    })

    // ── El deploy. `APP_VERSION` es la misma variable que el CI escribe en cada pase a `main` ∴ esto ⊥ es
    // un escenario inventado para el test: es literalmente lo que pasa en cada merge a `main`.
    const versionB = `9999.12.31-b${Date.now() % 100000}`
    execSync('npm run build', {
      stdio: 'inherit',
      env: { ...process.env, ...entornoSupabaseLocal(), APP_VERSION: versionB },
    })

    // `update()` fuerza la comprobación en el acto. El navegador la haría solo en la próxima
    // navegación (y como mucho cada 24 h); acá se pide para ⊥ tener que esperarla.
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration()
      await reg?.update()
    })

    // Se entero? Y respeto la pestania? Las dos juntas a proposito: los dos modos de falla se
    // distinguen por el VALOR, ⊥ por cual assertion salto. Con dos `poll` separados, el mutante
    // que devuelve el `skipWaiting()` moria en "⊥ llego a `waiting`" — cierto, pero ⊥ dice por
    // que, que es lo unico que sirve a las 3 de la maniana.
    await expect
      .poll(
        () =>
          page.evaluate(async () => {
            if ((window as unknown as { cambioDeControlador: boolean }).cambioDeControlador) {
              return 'se-activo-solo'
            }
            const reg = await navigator.serviceWorker.getRegistration()
            if (reg?.waiting) return 'esperando'
            if (reg?.installing) return 'instalando'
            return 'no-detectada'
          }),
        {
          timeout: 30_000,
          message:
            '`no-detectada` = el navegador ⊥ se entero de la version nueva. El chequeo compara el ' +
            '`sw.js` BYTE A BYTE: sin la version adentro es identico entre builds y ⊥ hay nada que ' +
            'anunciar, por mas que el bundle haya cambiado entero.\n' +
            '`se-activo-solo` = el SW nuevo se activo sin permiso y tomo la pestania abierta: el ' +
            'usuario quedo con JS viejo bajo un SW nuevo. Es el `skipWaiting()` en el `install`.',
        }
      )
      .toBe('esperando')

    // Y la marca en crudo, por si el poll pasó por el camino de `esperando` en el primer tick.
    expect(
      await page.evaluate(
        () => (window as unknown as { cambioDeControlador: boolean }).cambioDeControlador
      ),
      'el SW nuevo se activó SOLO y tomó la pestaña abierta: el usuario quedó con JS viejo bajo un ' +
        'SW nuevo. Es el `skipWaiting()` incondicional en el `install`.'
    ).toBe(false)

    expect(await versionDelSW(page, 'active'), 'la pestaña abierta cambió de versión sola').toBe(
      versionA
    )
    expect(await versionDelSW(page, 'waiting'), 'el SW en espera ⊥ es el de la versión nueva').toBe(
      versionB
    )

    // Y se anuncia: toda versión nueva es obligatoria (2026-10-12) ∴ el aviso es un diálogo
    // bloqueante. Es modal: el resto de la página queda `aria-hidden` y por ROL ⊥ se encuentra.
    await expect(page.getByRole('alertdialog')).toBeVisible({ timeout: 15_000 })

    // Y la pestaña sigue viva debajo: ⊥ alcanza con que ⊥ haya cambiado de controlador si la app
    // quedó rota igual. Por selector y ⊥ por rol, justamente por el `aria-hidden` del modal.
    await expect(page.locator('h1').first()).toBeVisible()

    // 3️⃣ Recién cuando la app lo pide, se aplica.
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration()
      reg?.waiting?.postMessage({ type: 'SKIP_WAITING' })
    })

    await expect
      .poll(
        () =>
          page.evaluate(
            () => (window as unknown as { cambioDeControlador: boolean }).cambioDeControlador
          ),
        { timeout: 20_000, message: 'el SW ⊥ tomó control después del `SKIP_WAITING`' }
      )
      .toBe(true)

    await page.reload()
    await esperarActivado(page)
    expect(await versionDelSW(page, 'active'), 'después de aplicar ⊥ quedó la versión nueva').toBe(
      versionB
    )
  })
})
