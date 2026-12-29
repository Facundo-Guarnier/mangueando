#!/usr/bin/env node
/**
 * verificar-seo.mjs — los errores de SEO/Open Graph que se pueden ver SIN red.
 *
 * ## Por que existe
 *
 * Esta familia falla **en silencio**: un `<meta>` mal puesto ⊥ renderiza nada, ⊥ tira nada y ⊥
 * rompe ningun test. Se ve en un resultado de busqueda o en una preview de WhatsApp — los dos
 * lugares que nadie del equipo mira.
 *
 * Medido en un repo real: tenia TODOS los `og:*` y un `robots.txt` invitando a
 * `facebookexternalhit`, y la tarjeta salia **sin imagen**, por dos bugs a la vez:
 *
 *   <meta property="og:image" content="/assets/logo.svg" />
 *                                      ^^^^^^^^^^^^^^^^^ relativa Y en SVG
 *
 * - **Relativa**: el scraper baja la URL desde SUS servidores ∴ ⊥ tiene base para resolver `/…`.
 * - **SVG**: Facebook/WhatsApp y Twitter ⊥ lo renderizan. Aceptan el tag y descartan la imagen.
 *
 * Los dos son verificables con un regex ∴ ⊥ hay excusa para que lleguen a produccion.
 *
 * ## Una app que ⊥ es publica
 *
 * `<meta name="robots" content="noindex" />` declara que la app ⊥ es (o todavia ⊥ es) un sitio
 * publico: una app recien creada ⊥ tiene dominio ni imagen, y exigirle `og:url` la obliga a
 * inventarlos. Con `noindex` ⊥ se exige `description` ni `og:*`; lo que SI este puesto se controla
 * igual (absolutas, SVG, relleno, `<title>`). Sin `noindex` se exige todo.
 *
 * 🔴 El riesgo es el contrario: publicar un sitio con el `noindex` olvidado ⊥ rompe nada y ⊥ aparece
 * en ningun buscador. Por eso ⊥ es un permiso silencioso: el aviso sale en CADA corrida.
 *
 * ## Lo que este script ⊥ hace
 *
 * ⊥ pide red. ⊥ valida que la imagen exista del otro lado ni que el dominio responda: eso lo
 * hacen los validadores (Sharing Debugger, Card Validator), y meter red aca convertiria un
 * chequeo determinista en uno intermitente que se termina ignorando.
 * 🔗 `guarnold-hub/base-proyectos/docs/guides/seo-y-open-graph.md` §6.
 *
 * Uso:
 *   node tools/seo/verificar-seo.mjs [index.html]
 */
import { readFileSync, existsSync } from 'node:fs'

const archivo = process.argv[2] ?? 'index.html'

if (!existsSync(archivo)) {
  console.error(`\n✖ ⊥ encuentro ${archivo}.`)
  console.error('  Pasale la ruta: node tools/seo/verificar-seo.mjs ruta/al/index.html\n')
  process.exit(1)
}

const html = readFileSync(archivo, 'utf8')

/**
 * Las etiquetas se buscan SIN los comentarios: un `<meta>` comentado ⊥ existe para el crawler. Con el
 * `noindex` es la diferencia entre exigir y ⊥: un comentario que lo explica seguiria aflojando el
 * chequeo despues de sacar la etiqueta. El relleno (§4) si se busca en el archivo entero.
 */
const quitarComentarios = (texto) => {
  // Hasta que no cambie: con una sola pasada, `<!-<!-- x -->- y -->` deja otro comentario armado.
  let antes
  do {
    antes = texto
    texto = texto.replace(/<!--[\s\S]*?-->/g, '')
  } while (texto !== antes)
  return texto
}
const sinComentarios = quitarComentarios(html)

/**
 * ⚠️ El atributo puede estar en OTRA linea que el `content`: Prettier parte los `<meta>` largos.
 * Un regex por linea ⊥ los ve — y "⊥ lo veo" se reporta igual que "⊥ esta", que es como un
 * chequeo miente. Por eso se matchea la etiqueta entera, con saltos de linea adentro.
 */
const tag = (attr, valor) => {
  const re = new RegExp(`<meta[^>]*\\b${attr}=["']${valor}["'][^>]*>`, 'is')
  const m = sinComentarios.match(re)
  if (!m) return null
  return m[0].match(/content=["']([^"']*)["']/is)?.[1] ?? ''
}

const problemas = []
const avisos = []

/** Las directivas de `robots`: `noindex, nofollow` son dos. */
const robots = (tag('name', 'robots') ?? '').split(',').map((d) => d.trim().toLowerCase())
const noindex = robots.includes('noindex')

// ── 1. Los que ! existir (salvo que la app declare que ⊥ es publica) ──────────
const OBLIGATORIOS = [
  [
    'name',
    'description',
    'es lo que Google muestra debajo del titulo. `og:description` ⊥ lo reemplaza',
  ],
  ['property', 'og:title', 'sin esto la tarjeta usa el `<title>` o nada'],
  ['property', 'og:image', 'sin imagen la tarjeta sale pelada'],
  ['property', 'og:url', 'el scraper ⊥ sabe que URL es la canonica de esta tarjeta'],
]
if (noindex) {
  avisos.push(
    '`noindex`: este sitio ⊥ aparece en ningun buscador, y por eso ⊥ se exigen `description` ni `og:*`.\n' +
      '    Si es publico, sacar <meta name="robots" content="noindex" /> y completar los metadatos.'
  )
} else {
  for (const [attr, nombre, porque] of OBLIGATORIOS) {
    if (tag(attr, nombre) === null)
      problemas.push(`FALTA  <meta ${attr}="${nombre}">\n         ${porque}`)
  }
  if (!/<link[^>]*rel=["']canonical["']/is.test(sinComentarios)) {
    avisos.push(
      '⊥ hay <link rel="canonical">: con dominio propio + preview del builder, Google elige mal'
    )
  }
}
if (!/<title>/i.test(sinComentarios)) problemas.push('FALTA  <title>')

// ── 2. Absolutas ──────────────────────────────────────────────────────────────
for (const [attr, nombre] of [
  ['property', 'og:image'],
  ['property', 'og:url'],
  ['name', 'twitter:image'],
]) {
  const v = tag(attr, nombre)
  if (!v) continue

  /**
   * `%VITE_ALGO%/...` ⊥ es una ruta relativa: es la sustitucion nativa de env de Vite, y al
   * buildear queda absoluta. Este chequeo lee el `index.html` FUENTE ∴ sin esta rama gritaba
   * sobre la unica forma correcta de tener una URL absoluta sin hardcodear el dominio.
   *
   * 🔴 ⊥ afloja la regla: exige que el placeholder este **al principio** (un `/img/%VAR%.png`
   * seguiria siendo relativo) y que el nombre sea de una env var de Vite. Y el build de Vite
   * FALLA si la variable ⊥ esta definida ∴ el caso "quedo el literal en produccion" ⊥ existe:
   * lo corta el build antes que esto.
   */
  if (/^%VITE_[A-Z0-9_]+%/.test(v)) continue

  if (!/^https?:\/\//i.test(v)) {
    problemas.push(
      `RELATIVA  ${nombre} = "${v}"\n` +
        `         El scraper la baja desde SUS servidores ∴ ⊥ tiene base para resolverla. ! ser absoluta.`
    )
  }
}

// ── 3. Formato de imagen ──────────────────────────────────────────────────────
for (const [attr, nombre] of [
  ['property', 'og:image'],
  ['name', 'twitter:image'],
]) {
  const v = tag(attr, nombre)
  if (v && /\.svg(\?|#|$)/i.test(v)) {
    problemas.push(
      `SVG  ${nombre} = "${v}"\n` +
        `         Ni Facebook/WhatsApp ni Twitter renderizan SVG: aceptan el tag y descartan la imagen. ! PNG o JPG.`
    )
  }
}

// ── 4. Contradicciones y placeholders ─────────────────────────────────────────
if (noindex && existsSync('public/robots.txt')) {
  const rt = readFileSync('public/robots.txt', 'utf8')
  if (/Allow:\s*\//i.test(rt) && !/Disallow:\s*\//i.test(rt)) {
    avisos.push(
      '`noindex` en el HTML y un `robots.txt` permisivo: se contradicen y decide el crawler, ⊥ vos'
    )
  }
}
if (tag('property', 'og:image') && !tag('property', 'og:image:width')) {
  avisos.push(
    '⊥ hay og:image:width/height: algunos scrapers muestran tarjeta chica en el primer fetch'
  )
}

/**
 * Un valor de ejemplo publicado es una AFIRMACION FALSA, ⊥ un campo vacio. Caso real: un JSON-LD
 * con `+1-555-0123` (el numero ficticio de las peliculas) que Google lee como dato verificado
 * del negocio. 🔗 la guia §4.
 */
const RELLENO = [
  /\+1-555-\d{4}/,
  /\bexample\.(com|org)\b/i,
  /\[COMPLETAR/i,
  /\[FILL PER PROJECT/i,
  /lorem ipsum/i,
  /tu-dominio|your-domain/i,
]
for (const re of RELLENO) {
  const m = html.match(re)
  if (m)
    problemas.push(
      `RELLENO  "${m[0]}" sigue en el HTML\n         Un campo ausente es correcto; uno con relleno es una afirmacion falsa.`
    )
}

// ── Salida ────────────────────────────────────────────────────────────────────
for (const a of avisos) console.log('⚠️  ' + a)

if (problemas.length > 0) {
  console.error(`\n✖ ${problemas.length} problema(s) de SEO/Open Graph en ${archivo}:\n`)
  for (const p of problemas) console.error('   ' + p + '\n')
  console.error('  Esto ⊥ rompe ningun test ni se ve en la pagina: se ve en el buscador y en las')
  console.error(
    '  previews de chat, que son los dos lugares que nadie mira. 🔗 guarnold-hub/base-proyectos/docs/guides/seo-y-open-graph.md\n'
  )
  process.exit(1)
}

console.log(
  noindex
    ? `\n✓ SEO/OG OK en ${archivo} — ⊥ publico (\`noindex\`): se controlo solo lo que esta puesto.`
    : `\n✓ SEO/OG OK en ${archivo} — absolutas, formato de imagen y tags minimos.`
)
console.log(
  '  ⚠️ Esto ⊥ reemplaza los validadores: que exista y este bien escrito ⊥ es que se vea.'
)
