import { test, expect } from '@playwright/test'

/**
 * La CSP puesta, contra la app de verdad.
 *
 * ## Por qué acá y ⊥ en la suite E2E
 *
 * Las cabeceras las aplica Netlify ∴ en local solo existen si algo las sirve: el plugin
 * `servirHeadersEnPreview` las lee de `public/_headers` — **el mismo archivo** que se despliega y
 * que verifica `tools/headers/verificar-headers.mjs`. La suite E2E corre contra `npm run dev`, y
 * ahí una CSP estricta rompería el HMR ∴ ⊥ puede vivir allá.
 *
 * ## ⚠️ Lo que esto ⊥ cubre, dicho en voz alta
 *
 * Esta suite corre **sin sesión** (🔗 `playwright.pwa.config.ts`) ∴ camina el shell público: HTML,
 * chunks, estilos, fuentes y la conexión de auth. **⊥ camina la app autenticada**, que es donde
 * viven las llamadas a servicios externos y a Storage. Esas quedan cubiertas por el `connect-src`
 * escrito a mano y por el `curl -sI` de después del deploy.
 *
 * ! Cada host del `connect-src` es una decisión: si el navegador ⊥ tiene por qué hablar con un
 *   servicio —porque lo hace el backend— ese host ⊥ va. La CSP queda entonces como **segunda
 *   capa**: si alguien reintroduce un `fetch` desde el cliente, el navegador lo bloquea.
 *
 * Decirlo es la mitad del valor: un test de CSP que ⊥ aclara su alcance se lee como "la CSP está
 * probada", y ⊥ lo está entera.
 */

/** Lo que el navegador dice cuando la CSP bloquea algo. Es un error de consola, ⊥ una excepción. */
const ES_VIOLACION = /Content Security Policy|Refused to (load|connect|execute|apply)/i

test.describe('CSP', () => {
  test('la cabecera llega, y la app arranca sin violarla', async ({ page }) => {
    const violaciones: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error' && ES_VIOLACION.test(msg.text())) violaciones.push(msg.text())
    })

    const respuesta = await page.goto('/')

    // 1️⃣ ¿Llegó? Sin esto el test daría verde **por ausencia de CSP**, que es el falso verde más
    // fácil de conseguir acá: si el plugin ⊥ corre, ⊥ hay nada que violar.
    const csp = respuesta?.headers()['content-security-policy']
    expect(csp, 'el preview ⊥ sirvió la CSP: el resto de este test ⊥ probaría nada').toBeTruthy()
    expect(csp, 'la CSP llegó sin `connect-src`').toContain('connect-src')

    // `img-src` sin comodín: una `<img>` a un host ajeno se carga sola al renderizar y
    // `connect-src` ⊥ la frena ∴ con `https:` abierto, el renderer de markdown es un canal de
    // exfiltración. 🔗 `docs/auditoria-seguridad-2026-09.md` §B4.
    const imgSrc = /img-src ([^;]+)/.exec(csp ?? '')?.[1] ?? ''
    expect(imgSrc, 'la CSP ⊥ declara `img-src`').toBeTruthy()
    for (const comodin of ['https:', 'http:', '*']) {
      expect(
        imgSrc.split(/\s+/),
        `\`img-src\` permite \`${comodin}\`: eso habilita una baliza de exfiltración por imagen`
      ).not.toContain(comodin)
    }

    // Y las otras, que viajan en el mismo archivo.
    const cabeceras = respuesta?.headers() ?? {}
    expect(cabeceras['x-frame-options']).toBe('DENY')
    expect(cabeceras['x-content-type-options']).toBe('nosniff')
    expect(cabeceras['referrer-policy']).toBe('strict-origin-when-cross-origin')

    // 2️⃣ ¿La app arranca igual? El `<h1>` prueba que React montó, ⊥ solo que el HTML se sirvió.
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 })
    await page.waitForLoadState('networkidle')

    expect(
      violaciones,
      'la CSP bloqueó algo que la app necesita. Cada línea dice QUÉ recurso y por cuál directiva:\n' +
        'agregá ese origen a la directiva que corresponda en `public/_headers`, ⊥ aflojes la CSP entera.'
    ).toEqual([])
  })
})
