import { describe, it, expect, afterEach } from 'vitest'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Tests de `tools/scripts/verificar-docs.mjs`.
 *
 * Este script cuida los docs de TODO el repo y hasta ahora ⊥ tenía un solo test: se probaba a mano
 * rompiendo cosas y mirando la salida. Eso funciona una vez — ⊥ sobrevive a la siguiente edición
 * del script, que es justo cuando importa.
 *
 * Prueba viva: al sumarle el chequeo de carpetas, el regex nuevo leía la columna "copiar a" de la
 * tabla (rutas como `tools/mcp/`) como si el índice nombrara esas carpetas, e inventaba fantasmas.
 * Se agarró de casualidad, leyendo la salida. El test "⊥ inventa fantasmas con la columna de
 * destino" es ese bug congelado.
 *
 * ## Por qué black-box y ⊥ importando funciones
 *
 * El script ⊥ exporta nada: corre sobre `process.cwd()` y sale con código. Se podría refactorizar
 * para exportar sus partes, pero entonces el test probaría las partes y ⊥ el script — y lo que
 * corre en CI es el script. Se lo spawnea con `cwd` en un repo de mentira, se parsea su `--json`,
 * y se afirma sobre exactamente lo que va a ver el CI.
 */

// La raíz se busca hacia arriba: este archivo vive en `tools/scripts/` en la plantilla y en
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
const SCRIPT = join(raizDelRepo(), 'tools/scripts/verificar-docs.mjs')

const temporales: string[] = []

afterEach(() => {
  while (temporales.length) rmSync(temporales.pop()!, { recursive: true, force: true })
})

/** Repo de mentira mínimo pero VÁLIDO: sin overrides, verificar-docs ! darle verde. */
function repoFalso(archivos: Record<string, string> = {}) {
  const raiz = mkdtempSync(join(tmpdir(), 'verifdocs-'))
  temporales.push(raiz)

  const base: Record<string, string> = {
    'README.md': 'Ver [las guías](docs/guides/README.md).\n',

    'docs/guides/README.md': '# Guías\n\n| Guía | Qué |\n|---|---|\n| `una-guia.md` | algo |\n',
    'docs/guides/una-guia.md': '# Una guía\n\nVuelve al [índice](README.md).\n',

    'docs/principles/README.md': '# Principios\n\n| `un-principio.md` | algo |\n',
    'docs/principles/un-principio.md': '# Un principio\n',

    // Tabla de 3 columnas: la tercera es "copiar a" y trae rutas con forma de carpeta.
    'tools/README.md':
      '# tools\n\n| Carpeta | Qué | Copiar a |\n|---|---|---|\n' +
      '| `scripts/` | utilidades | `tools/scripts/` |\n',
    'tools/scripts/algo.mjs': '// no es markdown\n',
  }

  for (const [ruta, contenido] of Object.entries({ ...base, ...archivos })) {
    const abs = join(raiz, ruta)
    mkdirSync(dirname(abs), { recursive: true })
    writeFileSync(abs, contenido, 'utf8')
  }
  return raiz
}

interface Salida {
  ok: boolean
  total: number
  problemas: { tipo: string; archivo: string; detalle: string }[]
}

function verificar(raiz: string) {
  const r = spawnSync(process.execPath, [SCRIPT, '--json'], { cwd: raiz, encoding: 'utf8' })
  return { codigo: r.status, ...(JSON.parse(r.stdout) as Salida) }
}

/** Los tipos de problema, para afirmar sin depender del orden. */
const tipos = (r: { problemas: Salida['problemas'] }) => r.problemas.map((p) => p.tipo)

describe('verificar-docs — el caso sano', () => {
  it('un repo bien formado sale verde y con código 0', () => {
    const r = verificar(repoFalso())
    // Si esto falla, todos los demás tests son mentira: estarían detectando el fixture, ⊥ el bug.
    expect(r.problemas).toEqual([])
    expect(r.ok).toBe(true)
    expect(r.codigo).toBe(0)
  })
})

describe('verificar-docs — links', () => {
  it('detecta un link relativo a un archivo que ⊥ existe', () => {
    const r = verificar(repoFalso({ 'README.md': 'Ver [esto](docs/guides/borrada.md).\n' }))
    expect(tipos(r)).toContain('link-roto')
    expect(r.codigo).toBe(1)
  })

  it('⊥ toca los links dentro de un bloque de código', () => {
    // Adentro de ``` hay rutas de ejemplo que ⊥ existen A PROPÓSITO.
    const r = verificar(
      repoFalso({
        'README.md':
          'Ver [las guías](docs/guides/README.md).\n\n```md\n[ejemplo](ruta/que/no/existe.md)\n```\n',
      })
    )
    expect(r.problemas).toEqual([])
  })

  it('⊥ toca los links inline con backticks', () => {
    const r = verificar(
      repoFalso({ 'README.md': 'Ver [las guías](docs/guides/README.md) y `[ej](no/existe.md)`.\n' })
    )
    expect(r.problemas).toEqual([])
  })

  it('⊥ sale a la red por los links externos', () => {
    // Un check que pega a internet deja de ser determinista y empieza a fallar solo.
    const r = verificar(
      repoFalso({
        'README.md':
          'Ver [las guías](docs/guides/README.md), [web](https://ejemplo.com/x.md) y [mail](mailto:a@b.com).\n',
      })
    )
    expect(r.problemas).toEqual([])
  })

  it('⊥ confunde un placeholder de plantilla con una ruta', () => {
    // Caso real: los `[texto](image-link)` del PULL_REQUEST_TEMPLATE.md de un upstream.
    const r = verificar(
      repoFalso({ 'README.md': 'Ver [las guías](docs/guides/README.md) y [img](image-link).\n' })
    )
    expect(r.problemas).toEqual([])
  })

  it('resuelve el link RELATIVO al archivo que lo contiene, ⊥ a la raíz', () => {
    // `una-guia.md` apunta a `un-principio.md`: ⊥ está al lado suyo, pero sí existe bajo
    // docs/principles/. Si resolviera contra la raíz esto pasaría por la razón equivocada.
    const r = verificar(
      repoFalso({ 'docs/guides/una-guia.md': '# g\n\nVer [el otro](un-principio.md).\n' })
    )
    expect(tipos(r)).toContain('link-roto')
  })
})

describe('verificar-docs — índices de archivos, en las dos direcciones', () => {
  it('una guía nueva sin fila en el índice → sin-indexar', () => {
    // Escrita y ⊥ indexada = nadie la encuentra = ⊥ existe.
    const r = verificar(repoFalso({ 'docs/guides/nueva.md': '# nueva\n' }))
    const p = r.problemas.find((x) => x.tipo === 'sin-indexar')
    expect(p?.archivo).toBe('docs/guides/nueva.md')
  })

  it('el índice nombra una guía borrada → indice-fantasma', () => {
    const r = verificar(
      repoFalso({
        'docs/guides/README.md':
          '# Guías\n\n| `una-guia.md` | algo |\n| `fantasma.md` | borrada |\n',
      })
    )
    const p = r.problemas.find((x) => x.tipo === 'indice-fantasma')
    expect(p?.detalle).toContain('fantasma.md')
  })

  it('un índice vacío ⊥ da verde: la guía de al lado queda sin indexar', () => {
    const r = verificar(repoFalso({ 'docs/principles/README.md': '' }))
    expect(tipos(r)).toContain('sin-indexar')
  })
})

describe('verificar-docs — índices de CARPETAS (tools/)', () => {
  it('una carpeta nueva sin fila en el índice → sin-indexar', () => {
    const r = verificar(repoFalso({ 'tools/flamante/x.ts': '// x\n' }))
    const p = r.problemas.find((x) => x.tipo === 'sin-indexar')
    expect(p?.archivo).toBe('tools/flamante')
  })

  it('el índice nombra una carpeta que ⊥ está → indice-fantasma', () => {
    const r = verificar(
      repoFalso({
        'tools/README.md':
          '# tools\n\n| Carpeta | Qué | Copiar a |\n|---|---|---|\n' +
          '| `scripts/` | utilidades | `tools/scripts/` |\n' +
          '| `inexistente/` | nada | `tools/inexistente/` |\n',
      })
    )
    const p = r.problemas.find((x) => x.tipo === 'indice-fantasma')
    expect(p?.detalle).toContain('inexistente')
  })

  it('solo lee la PRIMERA columna: ⊥ inventa fantasmas con el resto de la fila', () => {
    // ESTE es el bug que ya se cometió: un regex sin anclar al inicio de fila lee el resto de las
    // columnas como si el índice nombrara esas carpetas.
    //
    // El fixture tiene las DOS formas que aparecen en tablas reales, porque cada una destapa una
    // variante distinta del bug — con una sola, la mutación pasa y el test parece bueno sin serlo:
    //
    //   a) `react/`      — referencia cruzada a otra carpeta en la columna de descripción.
    //                      La agarra hasta un regex que exija backtick de cierre.
    //   b) `tools/mcp/`  — ruta de varios segmentos en la columna "copiar a".
    //                      Solo la agarra la variante que ⊥ exige backticks.
    //
    // Verificado mutando el script: con cualquiera de los dos regex sin anclar, esto falla.
    const r = verificar(
      repoFalso({
        'tools/README.md':
          '# tools\n\n| Carpeta | Qué | Copiar a |\n|---|---|---|\n' +
          '| `scripts/` | utilidades | `tools/scripts/` |\n' +
          '| `otra/` | cosas, se engancha desde `react/` | `src/analitica/` + `tools/mcp/` |\n',
        // ⚠️ `react/` NO se crea en disco a propósito: si existiera, el regex roto la encontraría
        // y ⊥ reportaría fantasma ∴ el test volvería a pasar con el bug puesto.
        'tools/otra/x.ts': '// x\n',
      })
    )
    expect(r.problemas).toEqual([])
  })
})

describe('verificar-docs — contrato de salida', () => {
  it('con --json ⊥ escribe en stdout nada que ⊥ sea JSON', () => {
    // Un agente o el CI parsean stdout. Un `console.log` decorativo lo rompe.
    const raiz = repoFalso({ 'README.md': 'Ver [roto](no/existe.md).\n' })
    const r = spawnSync(process.execPath, [SCRIPT, '--json'], { cwd: raiz, encoding: 'utf8' })
    expect(() => JSON.parse(r.stdout)).not.toThrow()
    expect(r.status).toBe(1)
  })

  it('el total coincide con la cantidad de problemas listados', () => {
    const r = verificar(repoFalso({ 'README.md': 'Dos [rotos](a/a.md) links [acá](b/b.md).\n' }))
    expect(r.total).toBe(r.problemas.length)
    expect(r.total).toBe(2)
  })
})

/**
 * `.verificar-docs.json` — para repos cuyo layout ⊥ es el de la plantilla (el hub tiene las guías
 * dentro de `base-proyectos/`). Lo que se prueba acá ⊥ es que "se pueda configurar": es que
 * configurarlo mal **⊥ pase en silencio**, que es como un chequeo se apaga sin que nadie lo note.
 */
describe('verificar-docs — configuración por .verificar-docs.json', () => {
  const config = (cfg: object) => ({ '.verificar-docs.json': JSON.stringify(cfg) })

  it('reemplaza los índices por defecto', () => {
    // `docs/guides` del fixture queda SIN chequear: se borra su guía y ⊥ hay fantasma.
    const r = verificar(
      repoFalso({
        ...config({ indices: [{ carpeta: 'notas', indice: 'notas/README.md' }] }),
        'docs/guides/README.md': '# Guías\n\n| `borrada.md` | ya ⊥ está |\n',
        'notas/README.md': '# Notas\n\n| `una.md` | algo |\n',
        'notas/una.md': '# Una\n',
      })
    )
    expect(r.problemas).toEqual([])
  })

  it('una carpeta CONFIGURADA que ⊥ existe es error, ⊥ un salto', () => {
    // Con la lista por defecto saltear está bien (⊥ todo repo tiene `docs/principles`).
    // Con una lista escrita a mano, saltear apaga el chequeo justo donde alguien lo pidió.
    const r = verificar(
      repoFalso(config({ indices: [{ carpeta: 'no-existe', indice: 'no-existe/README.md' }] }))
    )
    expect(tipos(r)).toContain('carpeta-inexistente')
    expect(r.codigo).toBe(1)
  })

  it('sin config, una carpeta por defecto que ⊥ existe se saltea callada', () => {
    // El contraste del test de arriba: si esto fallara, la distinción ⊥ existiría.
    const r = verificar(repoFalso())
    expect(tipos(r)).not.toContain('carpeta-inexistente')
  })

  it('`seccion` acota dónde se leen las entradas del índice', () => {
    // Caso real: el README de hallazgos tiene una tabla "dónde va cada cosa" cuya primera columna
    // es `TODO.md`. Sin acotar, eso se lee como entrada del índice → 2 fantasmas inventados.
    const r = verificar(
      repoFalso({
        ...config({
          indices: [{ carpeta: 'notas', indice: 'notas/README.md', seccion: 'Índice' }],
        }),
        'notas/README.md':
          '# Notas\n\n## Explicación\n\n| `TODO.md` | va en otro lado |\n\n' +
          '## Índice\n\n| `una.md` | algo |\n',
        'notas/una.md': '# Una\n',
      })
    )
    expect(r.problemas).toEqual([])
  })

  it('una `seccion` que ⊥ existe grita, ⊥ da verde', () => {
    // Alguien renombra el encabezado → el recorte da '' → 0 menciones → verde sin mirar nada.
    const r = verificar(
      repoFalso({
        ...config({ indices: [{ carpeta: 'notas', indice: 'notas/README.md', seccion: 'Otra' }] }),
        'notas/README.md': '# Notas\n\n## Índice\n\n| `una.md` | algo |\n',
        'notas/una.md': '# Una\n',
      })
    )
    expect(tipos(r)).toContain('seccion-inexistente')
    expect(r.codigo).toBe(1)
  })

  it('detecta el fantasma en un índice con forma de LISTA, ⊥ de tabla', () => {
    // `.claude/memory/MEMORY.md` indexa con `- [Título](archivo.md) — gancho`. Mirando solo tablas
    // esta dirección quedaba sin chequear, y eso ⊥ se nota: sigue en verde.
    const r = verificar(
      repoFalso({
        ...config({ indices: [{ carpeta: 'notas', indice: 'notas/README.md' }] }),
        'notas/README.md':
          '# Notas\n\n- [Una](una.md) — algo\n- [Fantasma](se-borro.md) — ⊥ está\n',
        'notas/una.md': '# Una\n',
      })
    )
    expect(tipos(r)).toContain('indice-fantasma')
  })

  it('un .verificar-docs.json roto corta, ⊥ cae a los defaults', () => {
    // Caer a los defaults daría VERDE sobre índices que ⊥ son los que se pidió chequear.
    const raiz = repoFalso({ '.verificar-docs.json': '{ esto no es json' })
    const r = spawnSync(process.execPath, [SCRIPT, '--json'], { cwd: raiz, encoding: 'utf8' })
    expect(r.status).toBe(1)
    expect(r.stderr).toContain('.verificar-docs.json')
  })
})
