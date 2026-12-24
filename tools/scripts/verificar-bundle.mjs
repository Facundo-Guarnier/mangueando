#!/usr/bin/env node
/**
 * Protege el trabajo de bundle: falla si el ARRANQUE vuelve a engordar.
 *
 * ## Por qué un chequeo aparte, y ⊥ solo el umbral de Lighthouse
 *
 * El score de Lighthouse mide muchas cosas a la vez, tarda, y corre **solo en PRs**. Este mira una
 * sola, es determinista, y corre también en la PC, sin navegador: cuántos KB baja el navegador **antes de
 * mostrar nada**.
 *
 * ## Por qué mira el CONJUNTO y ⊥ el tamaño del chunk de entrada
 *
 * Un `import` estático nuevo ⊥ engorda el archivo de entrada: **suma otro chunk al arranque**. Así
 * se coló `highlight.js` hasta en la pantalla de login (2026-08-28) — un import estático en la
 * paleta de comandos, que monta un layout que ⊥ es lazy. El archivo de entrada ⊥ cambió de tamaño;
 * lo que cambió fue cuántos archivos pide `index.html`.
 *
 * ∴ acá se mide lo que referencia `index.html`: el script de entrada más sus `modulepreload`.
 *
 * Uso: `npm run build && node tools/scripts/verificar-bundle.mjs [--tope=<KB>]`
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const DIST = join(process.cwd(), 'dist')

/**
 * Medido el 2026-08-28: 714 KB (entrada 328 + vendor-react 196 + vendor-supabase 190).
 * Antes del trabajo de bundle de ese día eran ~1,2 MB. El techo deja aire para crecer.
 *
 * Cada proyecto puede fijar el suyo con `--tope=<KB>` en su script de npm, sin tocar este archivo
 * (lo reparte la plantilla). Al subirlo, anotar el número medido en el commit que lo cambia.
 */
const TOPE_POR_DEFECTO_KB = 820
const argTope = process.argv.find((a) => a.startsWith('--tope='))
const TOPE_ARRANQUE_KB = argTope ? Number(argTope.slice('--tope='.length)) : TOPE_POR_DEFECTO_KB
if (!Number.isFinite(TOPE_ARRANQUE_KB) || TOPE_ARRANQUE_KB <= 0) {
  console.error(`\n✖ --tope inválido: ${argTope}\n`)
  process.exit(1)
}

/** Librerías pesadas que ⊥ ! viajar en el arranque: cada una tiene su chunk propio. */
const PROHIBIDAS = [
  { marca: 'hljs', que: 'highlight.js (resaltado de sintaxis)' },
  { marca: 'driver-popover', que: 'driver.js (tour de onboarding)' },
  { marca: 'JSZip', que: 'jszip (exportar)' },
]

function salir(mensaje) {
  console.error('\n✖ ' + mensaje + '\n')
  process.exit(1)
}

if (!existsSync(join(DIST, 'index.html'))) {
  salir('⊥ existe dist/index.html. Corré `npm run build` antes de este chequeo.')
}

/**
 * ⚠️ Un `dist/` viejo hace que este chequeo valide el build de ayer y diga que todo bien.
 *
 * ⊥ es teórico: apareció escribiéndolo. Al probar el chequeo contra un cambio que ⊥ compilaba, el
 * build falló, `dist/` quedó intacto, y el script dio verde sobre el build ANTERIOR — o sea que
 * el chequeo estaba midiendo un artefacto que ⊥ correspondía al código. Un falso verde con la
 * forma exacta de lo que este script existe para evitar.
 */
const buildEn = statSync(join(DIST, 'index.html')).mtimeMs
const fuentesMasNuevas = []
for (const raiz of ['src', 'index.html', 'vite.config.ts', 'package.json']) {
  const ruta = join(process.cwd(), raiz)
  if (!existsSync(ruta)) continue
  const pila = [ruta]
  while (pila.length) {
    const actual = pila.pop()
    const info = statSync(actual)
    if (info.isDirectory()) {
      for (const hijo of readdirSync(actual)) pila.push(join(actual, hijo))
    } else if (info.mtimeMs > buildEn) {
      fuentesMasNuevas.push(actual.replace(process.cwd(), '').replace(/^[\/]/, ''))
    }
  }
}

if (fuentesMasNuevas.length > 0) {
  salir(
    'el `dist/` es más viejo que el código: hay ' +
      fuentesMasNuevas.length +
      ' archivo(s) modificados después del último build, p.ej. ' +
      fuentesMasNuevas.slice(0, 3).join(', ') +
      '.\n\n  Este chequeo estaría validando un build que ⊥ corresponde al código de ahora.\n' +
      '  Corré `npm run build` primero (en CI: `npm run build && node tools/scripts/verificar-bundle.mjs`).'
  )
}

const html = readFileSync(join(DIST, 'index.html'), 'utf8')
const delArranque = [
  ...new Set([...html.matchAll(/assets\/([A-Za-z0-9_.-]+\.js)/g)].map((m) => m[1])),
]

if (delArranque.length === 0) {
  salir(
    '⊥ encontré ningún `assets/*.js` en index.html: el build cambió de forma y este chequeo ' +
      'estaría midiendo el aire.'
  )
}

const pesos = delArranque.map((n) => ({
  n,
  kb: Math.round(statSync(join(DIST, 'assets', n)).size / 1024),
}))
const totalKb = pesos.reduce((a, x) => a + x.kb, 0)

const contenido = delArranque.map((n) => readFileSync(join(DIST, 'assets', n), 'utf8')).join('\n')
const coladas = PROHIBIDAS.filter(({ marca }) => contenido.includes(marca))
const pesadosPorNombre = delArranque.filter((n) => n.startsWith('vendor-markdown'))

if (coladas.length > 0 || pesadosPorNombre.length > 0) {
  const lista = [
    ...coladas.map(({ que }) => '    · ' + que),
    ...pesadosPorNombre.map((n) => '    · ' + n),
  ].join('\n')
  salir(
    'estas librerías volvieron al arranque:\n' +
      lista +
      '\n\n  Las baja TODO usuario en TODA carga, incluida la pantalla de login.\n' +
      '  Buscá el `import` estático nuevo: alcanza con uno en un componente que monte el layout\n' +
      '  (que ⊥ es lazy) para clavar la librería al arranque, diga lo que diga `manualChunks`.\n' +
      '  Arreglo: `lazy()` en ese componente, o `await import()` adentro de la función.'
  )
}

/**
 * Source maps: los DOS lados, o esta mal puesto.
 *
 * `build.sourcemap: 'hidden'` ! producir dos hechos a la vez:
 *   1. hay archivos `.map` en `dist/` — sin ellos, todo stack que llega al error tracker es de
 *      codigo minificado (`a.b is not a function`, linea 1 columna 48210) y todo el aparato de
 *      captura y redaccion de PII entrega algo que ⊥ es accionable;
 *   2. ⊥ hay ningun comentario `sourceMappingURL` en los `.js` servidos — con el, el navegador
 *      pide el mapa y **el codigo fuente queda publico en produccion**.
 *
 * 🔴 Verificar UNA sola de las dos ⊥ sirve, y es el error facil: `sourcemap: false` cumple la (2)
 * y `sourcemap: true` cumple la (1). Son justo los dos valores que este chequeo existe para
 * distinguir de `'hidden'`. Preguntar por las dos es lo unico que separa los tres casos.
 */
const mapas = readdirSync(join(DIST, 'assets')).filter((n) => n.endsWith('.map'))
// Solo el comentario real (`//# sourceMappingURL=` al inicio de linea): con `.includes` daba
// falso positivo con librerias que tienen la palabra en un string (Excalidraw arma CSS inline).
const COMENTARIO_MAPA = /^\/\/[#@]\s*sourceMappingURL=/m
const conComentario = readdirSync(join(DIST, 'assets'))
  .filter((n) => n.endsWith('.js'))
  .filter((n) => COMENTARIO_MAPA.test(readFileSync(join(DIST, 'assets', n), 'utf8')))

const SALTO = String.fromCharCode(10)

if (mapas.length === 0) {
  salir(
    [
      String.raw`⊥ hay source maps en dist/assets/.`,
      String.raw`  Todo stack que llegue al error tracker va a ser de codigo minificado ∴ ⊥ accionable.`,
      String.raw`  Arreglo: build.sourcemap: 'hidden' en vite.config.ts.`,
    ].join(SALTO)
  )
}

if (conComentario.length > 0) {
  salir(
    [
      conComentario.length + String.raw` archivo(s) llevan el comentario sourceMappingURL:`,
      ...conComentario.map((n) => String.raw`    · ` + n),
      String.raw`  El navegador va a pedir el mapa ∴ **el codigo fuente queda publico**. En un repo`,
      String.raw`  de cliente eso es un problema real. 'hidden' genera los mapas y ⊥ escribe el`,
      String.raw`  comentario: revisa que build.sourcemap diga 'hidden' y ⊥ true.`,
    ].join(SALTO)
  )
}

if (totalKb > TOPE_ARRANQUE_KB) {
  salir(
    'el arranque pesa ' +
      totalKb +
      ' KB y el tope es ' +
      TOPE_ARRANQUE_KB +
      ' KB:\n' +
      pesos.map((x) => '    ' + String(x.kb).padStart(4) + ' KB  ' + x.n).join('\n') +
      '\n\n  Son los KB que el navegador ! bajar antes de mostrar NADA.\n' +
      '  Si el crecimiento es legítimo, subí el tope **con el número medido al lado**.'
  )
}

console.log(
  '✓ Bundle OK — arranque ' +
    totalKb +
    ' KB en ' +
    delArranque.length +
    ' chunks (tope ' +
    TOPE_ARRANQUE_KB +
    '), sin librerías pesadas.'
)
