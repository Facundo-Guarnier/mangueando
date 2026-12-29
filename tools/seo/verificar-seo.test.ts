import { describe, it, expect, afterEach } from 'vitest'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Tests de `tools/seo/verificar-seo.mjs`, corriendo el script: el pre-commit y el CI ven su salida y
 * su código, ⊥ sus funciones.
 *
 * Lo que más importa acá es `noindex`: afloja el chequeo ∴ hay que probar que afloja SOLO la
 * ausencia de metadatos, y que sin la etiqueta sigue tan estricto como siempre.
 */

// La raíz se busca hacia arriba: este archivo vive en `tools/seo/` en la plantilla y en
// `tests/unit/scripts/` en el piloto, y tiene que ser idéntico en los dos lados.
function raizDelRepo() {
  let d = dirname(fileURLToPath(import.meta.url))
  while (!existsSync(join(d, 'package.json'))) {
    const arriba = resolve(d, '..')
    if (arriba === d) throw new Error('⊥ encontré package.json')
    d = arriba
  }
  return d
}
const SCRIPT = join(raizDelRepo(), 'tools/seo/verificar-seo.mjs')

const temporales: string[] = []

afterEach(() => {
  while (temporales.length) rmSync(temporales.pop()!, { recursive: true, force: true })
})

const NOINDEX = '<meta name="robots" content="noindex" />'
const TITULO = '<title>Una app</title>'
const PUBLICOS = `
  <meta name="description" content="Qué hace la app" />
  <link rel="canonical" href="https://app.test/" />
  <meta property="og:title" content="Una app" />
  <meta property="og:url" content="https://app.test/" />
  <meta property="og:image" content="https://app.test/og.png" />
  <meta property="og:image:width" content="1200" />`

/** Corre el script sobre un `index.html` con ese `<head>`, en una carpeta propia. */
function verificar(head: string, robotsTxt?: string) {
  const raiz = mkdtempSync(join(tmpdir(), 'verifseo-'))
  temporales.push(raiz)
  writeFileSync(
    join(raiz, 'index.html'),
    `<!doctype html>\n<html lang="es">\n<head>\n${head}\n</head>\n<body></body>\n</html>\n`
  )
  if (robotsTxt !== undefined) {
    mkdirSync(join(raiz, 'public'))
    writeFileSync(join(raiz, 'public', 'robots.txt'), robotsTxt)
  }
  const r = spawnSync(process.execPath, [SCRIPT], { cwd: raiz, encoding: 'utf8' })
  return { codigo: r.status, salida: `${r.stdout}${r.stderr}` }
}

describe('sitio público (sin noindex)', () => {
  it('con todos los metadatos pasa, y ⊥ habla de noindex', () => {
    const r = verificar(TITULO + PUBLICOS)
    expect(r.salida).not.toMatch(/noindex/)
    expect(r.codigo).toBe(0)
  })

  it('exige description, og:title, og:image y og:url', () => {
    const r = verificar(TITULO)
    expect(r.codigo).toBe(1)
    for (const m of ['name="description"', 'og:title', 'og:image', 'og:url']) {
      expect(r.salida).toContain(`FALTA  <meta ${m.startsWith('name') ? m : `property="${m}"`}>`)
    }
  })

  it('`robots` sin noindex ⊥ afloja nada', () => {
    expect(verificar(`${TITULO}<meta name="robots" content="index, follow" />`).codigo).toBe(1)
  })

  it('un noindex COMENTADO ⊥ cuenta: para el crawler ⊥ existe', () => {
    const r = verificar(`${TITULO}<!-- al publicar, sacar ${NOINDEX} -->`)
    expect(r.codigo).toBe(1)
    expect(r.salida).toMatch(/FALTA/)
  })

  it('un metadato comentado tampoco cuenta como puesto', () => {
    expect(verificar(`${TITULO}<!-- ${PUBLICOS} -->`).codigo).toBe(1)
  })

  it('un comentario que se arma al sacar otro tampoco cuenta', () => {
    expect(verificar(`${TITULO}<!-<!-- x -->- ${PUBLICOS} -->`).codigo).toBe(1)
  })
})

describe('app que declara que ⊥ es pública (noindex)', () => {
  it('⊥ exige description ni og:*, y lo avisa', () => {
    const r = verificar(TITULO + NOINDEX)
    expect(r.salida).toMatch(/⚠️ {2}`noindex`: este sitio ⊥ aparece en ningun buscador/)
    expect(r.salida).not.toMatch(/FALTA/)
    expect(r.codigo).toBe(0)
  })

  it('reconoce la directiva entre otras, en mayúsculas y con la etiqueta partida en líneas', () => {
    const partida = '<meta\n  content="NOFOLLOW, NoIndex"\n  name="robots"\n/>'
    expect(verificar(TITULO + partida).codigo).toBe(0)
  })

  it.each([
    ['og:image relativa', '<meta property="og:image" content="/og.png" />', /RELATIVA {2}og:image/],
    [
      'og:image en SVG',
      '<meta property="og:image" content="https://a.test/og.svg" />',
      /SVG {2}og:image/,
    ],
    ['relleno', '<meta name="description" content="[COMPLETAR]" />', /RELLENO/],
    ['relleno en un comentario', '<!-- [COMPLETAR: descripción] -->', /RELLENO/],
  ])('lo que está puesto se controla igual: %s', (_, extra, esperado) => {
    const r = verificar(TITULO + NOINDEX + extra)
    expect(r.salida).toMatch(esperado)
    expect(r.codigo).toBe(1)
  })

  it('un <title> que quedó con el relleno de la plantilla es un problema', () => {
    const r = verificar('<title>[FILL PER PROJECT: Nombre visible de la app]</title>' + NOINDEX)
    expect(r.salida).toMatch(/RELLENO {2}"\[FILL PER PROJECT"/)
    expect(r.codigo).toBe(1)
  })

  it('el <title> se exige siempre', () => {
    const r = verificar(NOINDEX)
    expect(r.salida).toMatch(/FALTA {2}<title>/)
    expect(r.codigo).toBe(1)
  })

  it('avisa si robots.txt invita a indexar', () => {
    const r = verificar(TITULO + NOINDEX, 'User-agent: *\nAllow: /\n')
    expect(r.salida).toMatch(/se contradicen/)
    expect(r.codigo).toBe(0)
  })
})
