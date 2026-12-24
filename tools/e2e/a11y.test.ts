import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

/**
 * Chequeo de accesibilidad sobre las pantallas YA INTEGRADAS.
 *
 * Complementa, ⊥ reemplaza, a los otros dos niveles:
 *   - `eslint-plugin-jsx-a11y` mira el JSX **estático** (falta un `alt`, un `div` clicable).
 *   - El addon a11y de Ladle mira **componentes aislados**.
 *   - Esto mira la **página armada**: contraste real, orden de foco, landmarks, ids duplicados
 *     — cosas que ⊥ existen hasta que los componentes conviven en una pantalla.
 *
 * Se filtra a `serious` + `critical` a propósito: `minor`/`moderate` traen mucho ruido de
 * librerías de terceros, y una suite que siempre falla se termina ignorando. Subir el listón
 * cuando estos dos niveles esten en cero.
 */

const NIVELES_QUE_IMPORTAN = ['moderate', 'serious', 'critical']

/**
 * ⚠️ **Hasta 2026-08-26 este archivo medía la PANTALLA DE LOGIN, ⊥ la app.**
 *
 * Sin sesión, `App.tsx` redirige todo a `/login` ∴ los dos tests de abajo analizaban la misma
 * página — la de login — y el de "la pantalla de proyectos" ⊥ había visto nunca un proyecto.
 * Los 3 hallazgos que se arreglaron entonces son todos de `LoginPage`, y eso ya era la pista.
 * El "0 violaciones" era real y medía el lugar equivocado, que es la peor combinación: un número
 * verdadero que hace creer que se verificó algo más grande.
 *
 * Con `e2e/global-setup.ts` entrando de verdad, la primera corrida encontró 3 violaciones que
 * llevaban ahí desde siempre: `button-name` **crítica** en el FAB de captura (el botón central
 * de la app, sin nombre para un lector), `aria-progressbar-name` en el progreso de cada tarjeta,
 * y `color-contrast` en el cartel de columna vacía del kanban.
 *
 * Estado medido sobre `/login` (2026-08-25, lo que este comentario describía antes):
 *   60 elementos · 34 reglas pasadas · **0 violaciones en TODO nivel**.
 *
 * Por eso el umbral incluye `moderate`: llegar a cero es lo que permite subirlo, y subirlo es lo
 * que hace que el logro quede PROTEGIDO. Un umbral que queda por encima de la realidad deja de
 * medir — la proxima regresion pasa sin que nadie se entere.
 *
 * Lo que se arreglo para llegar aca (los 3 vivian en LoginPage, que renderiza FUERA del AppShell
 * y por eso ⊥ heredaba su <main>):
 *   - `landmark-one-main`    → <main> propio en LoginPage.
 *   - `page-has-heading-one` → <h1> directo (CardTitle renderiza <h3> y ⊥ acepta `asChild`).
 *   - `region`               → resuelto por el <main>: ya ⊥ hay contenido fuera de un landmark.
 */
/**
 * 🔴 Etiquetas que apuntan a un `id` que ⊥ existe — el hueco que **⊥ tapa ninguna herramienta**.
 *
 * Medido el 2026-08-28 rompiendo a propósito un `htmlFor` en un diálogo:
 *   - **axe da verde**: el `<input>` igual tiene nombre accesible, se lo da el `placeholder`.
 *   - **ESLint da verde**: `label-has-associated-control` mira que el `htmlFor` **esté**, ⊥ que
 *     resuelva a un elemento.
 *
 * O sea que un `htmlFor` mal escrito —un `useId()` que se cambió de lugar, un copiar-pegar entre
 * dos campos— ⊥ lo reporta nadie. Para el usuario: **el clic en la etiqueta ⊥ enfoca el campo**, y
 * el lector de pantalla anuncia el placeholder en vez del rótulo. Silencioso de punta a punta.
 *
 * ⚠️ Que hoy dé 0 en todas las pantallas ⊥ vuelve al chequeo redundante: es exactamente el estado
 * que se quiere conservar, y hasta ahora ⊥ lo conservaba nada.
 */
async function etiquetasHuerfanas(page: import('@playwright/test').Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('label[for]')]
      .filter((l) => !document.getElementById((l as HTMLLabelElement).htmlFor))
      .map(
        (l) => `<label for="${(l as HTMLLabelElement).htmlFor}">${l.textContent?.trim()}</label>`
      )
  )
}

/** Corre axe sobre lo que hay AHORA en pantalla. Lo usan las dos suites. */
async function escanear(page: import('@playwright/test').Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()

  return violations.filter((v) => NIVELES_QUE_IMPORTAN.includes(v.impact ?? ''))
}

/** Corre axe sobre la URL dada y devuelve solo las violaciones que importan. */
async function violacionesSerias(page: import('@playwright/test').Page, url: string) {
  await page.goto(url)
  // Sin esto se analiza el esqueleto de carga en vez de la pantalla real.
  await page.waitForLoadState('networkidle')

  // 🔴 Una pagina que ⊥ cargo ⊥ tiene violaciones: axe devuelve `[]` y el test da VERDE.
  // ⊥ es teorico — paso el 2026-08-26: un error de sintaxis en `Kanban.tsx` dejo
  // `/projects` sin renderizar y estos dos tests siguieron en verde. El modo de falla es
  // indistinguible del exito ∴ hay que afirmar que la pantalla existe ANTES de medirla.
  await expect(page.locator('main')).toBeVisible({ timeout: 15_000 })
  await expect(page).not.toHaveURL(/\/login/)

  return escanear(page)
}

/** Mensaje legible: qué regla, en qué elemento y cómo se arregla. */
function describir(violaciones: Awaited<ReturnType<typeof violacionesSerias>>) {
  return violaciones
    .map((v) => {
      // Va tambien el HTML del nodo: con clases de Tailwind el selector suele ser algo como
      // `.focus\:outline-none`, que ⊥ alcanza para encontrar el componente en el codigo.
      const nodos = v.nodes.slice(0, 3).map(
        (n) => `      ${n.target.join(' ')}
        ${n.html.slice(0, 200)}`
      )
      return [`  [${v.impact}] ${v.id}: ${v.help}`, ...nodos, `      → ${v.helpUrl}`].join('\n')
    })
    .join('\n\n')
}

/**
 * Las pantallas que el usuario puede abrir desde la navegación.
 *
 * ⚠️ Estaban solo `/` y `/projects` — las otras 5 ⊥ las había mirado nadie, y una pantalla que ⊥
 * se mide ⊥ está "bien": está sin medir. Se agregan todas de una porque el harness ya existe y el
 * costo por ruta es una línea.
 *
 * `/share-target` va con query: es la ruta que abre Android al compartir, y sin `?text=` renderiza
 * un caso distinto (textarea vacío) del que ve el usuario de verdad.
 */
/**
 * ⚠️ **Lo que este archivo ⊥ puede prometer.** La primera corrida sobre las 5 pantallas nuevas
 * encontró una violación `button-name` **crítica** en `/settings`: un `SelectTrigger` de Radix
 * renderizado **sin texto**, ∴ sin nombre para un lector de pantalla.
 *
 * Al intentar fijarla con un mutante (sacarle el `aria-label` de vuelta) **⊥ volvió a fallar**.
 * El motivo: el trigger toma su nombre de su CONTENIDO, y el contenido depende de datos —
 * `user_settings` + la lista de modelos. En la ventana en que esos datos ⊥ llegaron, el botón está
 * vacío; una vez cargados, tiene nombre. Axe cayó una vez adentro de esa ventana.
 *
 * O sea: para esta clase de violación, **verde acá ⊥ es prueba**. El arreglo fue ponerle
 * `aria-label` explícito a los 6 selects de Configuración, que hace que el nombre ⊥ dependa de
 * datos cargados. Quedan otros 8 `SelectTrigger` en la app cuyo nombre sale del contenido: hoy
 * están bien **porque el valor coincide con una opción**, que es una propiedad de los datos, ⊥ del
 * código.
 */
/**
 * [COMPLETAR POR PROYECTO] Las pantallas de ESTE proyecto. Las de abajo son las del piloto.
 *
 * ⚠️ Medí el estado inicial antes de confiar en estos tests: una pantalla que ⊥ carga ⊥ tiene
 * violaciones —axe devuelve `[]` y el test da VERDE—, por eso el helper afirma que la pantalla
 * existe ANTES de medirla.
 */
const PANTALLAS: Array<[string, string]> = [
  ['inicial (inbox)', '/'],
  ['proyectos', '/projects'],
  ['archivo', '/archive'],
  ['configuración', '/settings'],
  ['papelera', '/trash'],
  ['documentación', '/docs'],
  ['compartir desde otra app', '/share-target?text=texto+compartido'],
]

test.describe('Accesibilidad', () => {
  for (const [nombre, ruta] of PANTALLAS) {
    test(`la pantalla ${nombre} ⊥ tiene violaciones serias`, async ({ page }) => {
      const violaciones = await violacionesSerias(page, ruta)
      expect(
        violaciones,
        `
${describir(violaciones)}
`
      ).toEqual([])

      expect(
        await etiquetasHuerfanas(page),
        'hay etiquetas apuntando a un id inexistente: el clic ⊥ enfoca el campo, y ⊥ lo reporta ' +
          'ni axe ni ESLint'
      ).toEqual([])
    })
  }
})

/**
 * 🔴 Los DIÁLOGOS, que ⊥ los auditaba nadie.
 *
 * La suite de arriba hace `goto` y mide. Un modal que ⊥ se abre **⊥ se audita** — y es donde vive
 * la mayoría de los formularios de esta app. Está escrito en la propia guía de accesibilidad
 * (*"axe mide el DOM COMO SE RENDERIZA, en los estados que tu test visita"*) y aún así el estado
 * "diálogo abierto" ⊥ lo visitaba ninguno.
 *
 * ⚠️ Cada test ! **afirmar que el diálogo abrió** antes de medir. Sin eso, un botón renombrado deja
 * el modal cerrado, axe mide la pantalla de atrás —que ya está en verde por la otra suite— y el
 * test pasa afirmando exactamente nada. Es el mismo modo de falla que la pantalla que ⊥ renderiza.
 */
/**
 * [COMPLETAR POR PROYECTO] Los diálogos de ESTE proyecto. Los dos de abajo son del piloto y están
 * como molde: lo que ! copiarse son **las dos reglas**, ⊥ los selectores.
 */
test.describe('Accesibilidad — diálogos', () => {
  test('la captura rápida ⊥ tiene violaciones serias', async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    // `.first()`: con el inbox vacío el estado vacío suma otro «Nota rápida»; el del encabezado va antes.
    await page.getByRole('button', { name: 'Nota rápida', exact: true }).first().click()

    // La prueba de que el diálogo está abierto ANTES de medir.
    await expect(page.getByPlaceholder(/captur[aá] tu idea/i)).toBeVisible({ timeout: 10_000 })

    const violaciones = await escanear(page)
    expect(
      violaciones,
      `
${describir(violaciones)}
`
    ).toEqual([])
    expect(await etiquetasHuerfanas(page), 'etiquetas apuntando a un id inexistente').toEqual([])
  })

  test('el diálogo de nuevo proyecto ⊥ tiene violaciones serias', async ({ page }) => {
    await page.goto('/projects')
    await page.waitForLoadState('networkidle')
    await page
      .getByRole('button', { name: /nuevo proyecto|new project|agregar/i })
      .first()
      .click()

    // ⚠️ La guarda es el ROL, ⊥ `getByLabel`. Con `getByLabel` el test igual se ponía rojo al
    // romper la etiqueta — pero **por la guarda, ⊥ por axe** ∴ ⊥ probaba que axe entrara al
    // diálogo, que es justamente lo que hay que demostrar. Una guarda ⊥ puede depender de lo
    // mismo que el test mide.
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10_000 })

    const violaciones = await escanear(page)
    expect(
      violaciones,
      `
${describir(violaciones)}
`
    ).toEqual([])
    expect(await etiquetasHuerfanas(page), 'etiquetas apuntando a un id inexistente').toEqual([])
  })
})
