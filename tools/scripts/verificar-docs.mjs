#!/usr/bin/env node
/**
 * verificar-docs.mjs — chequea que la documentación ⊥ mienta.
 *
 * Tres cosas, y las tres se pudren en silencio:
 *   1. Links relativos rotos       → alguien renombró un archivo y ⊥ actualizó quien lo apunta.
 *   2. Guías sin entrada en el índice → se escribió y ⊥ se indexó ∴ nadie la encuentra ∴ ⊥ existe.
 *   3. Entradas del índice sin guía   → apunta a algo borrado.
 *
 * Los casos 2 y 3 son el mismo problema en las dos direcciones, y por eso se chequean los dos:
 * mirar solo uno deja pasar la mitad.
 *
 * Uso:
 *   node tools/scripts/verificar-docs.mjs            # desde la raíz del repo
 *   node tools/scripts/verificar-docs.mjs --json     # para agentes / CI
 *
 * Sale con código 1 si hay algo roto → sirve como paso de CI o de pre-commit.
 */

import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { join, dirname, resolve, relative, sep } from 'node:path'

const raiz = process.cwd()
const json = process.argv.includes('--json')

/** Carpetas que ⊥ se miran: ⊥ las escribimos nosotros. */
const IGNORADAS = new Set([
  'node_modules',
  '.git',
  'dist',
  'coverage',
  'playwright-report',
  'test-results',
  '.lighthouseci',
  'android',
  'ios',
  '.next',
  'build',
  // Material de borrador: se escribe rapido, se tira, y sus links ⊥ se mantienen.
  // Lintearlo produce ruido que hace que se ignore TODA la salida.
  'tmp',
  '.tmp',
  'scratch',
])

/**
 * Índices bidireccionales: carpeta ↔ el archivo que la indexa.
 * Agregar acá cualquier carpeta con un README que pretenda listar su contenido.
 */
const INDICES_POR_DEFECTO = [
  { carpeta: 'docs/guides', indice: 'docs/guides/README.md' },
  { carpeta: 'docs/principles', indice: 'docs/principles/README.md' },
  // Carpetas (⊥ archivos): `subcarpetas: true`. Una pieza nueva en tools/ sin fila en el índice
  // ⊥ la encuentra nadie — que es lo mismo que ⊥ haberla escrito.
  { carpeta: 'tools', indice: 'tools/README.md', subcarpetas: true },
]

/**
 * `.verificar-docs.json` en la raíz — opcional. Deja usar esto en un repo cuyo layout ⊥ es el de
 * la plantilla (ej.: el hub, donde las guías viven en `base-proyectos/docs/`).
 *
 *   { "indices": [{ "carpeta": "...", "indice": "...", "subcarpetas": false }],
 *     "ignorar": ["carpeta-extra"] }
 *
 * 🔴 La diferencia que ⊥ es cosmética: con la lista POR DEFECTO, una carpeta que ⊥ existe se
 * saltea (⊥ todo proyecto tiene `docs/principles`). Con una lista CONFIGURADA a mano, una carpeta
 * que ⊥ existe es un **error**: alguien la nombró y ⊥ está ∴ o se renombró y el chequeo dejó de
 * mirarla en silencio, o el config quedó viejo. Saltear ahí apaga el chequeo justo donde importa.
 */
let INDICES = INDICES_POR_DEFECTO
let indicesConfigurados = false
const rutaConfig = join(raiz, '.verificar-docs.json')
if (existsSync(rutaConfig)) {
  let cfg
  try {
    cfg = JSON.parse(readFileSync(rutaConfig, 'utf8'))
  } catch (e) {
    console.error(`✗ .verificar-docs.json ⊥ es JSON válido: ${e.message}`)
    process.exit(1) // ⊥ seguir con los defaults: daría verde sobre lo que ⊥ se pidió chequear
  }
  if (Array.isArray(cfg.indices)) {
    INDICES = cfg.indices
    indicesConfigurados = true
  }
  for (const d of cfg.ignorar ?? []) IGNORADAS.add(d)
}

function listarMarkdown(dir, acumulado = []) {
  for (const entrada of readdirSync(dir, { withFileTypes: true })) {
    if (IGNORADAS.has(entrada.name)) continue
    const ruta = join(dir, entrada.name)
    if (entrada.isDirectory()) listarMarkdown(ruta, acumulado)
    else if (entrada.name.endsWith('.md')) acumulado.push(ruta)
  }
  return acumulado
}

const problemas = []

// ── 1. Links relativos ────────────────────────────────────────────────────────
// Solo los que apuntan a un archivo del repo. http(s), mailto y anclas puras se saltean:
// verificar una URL externa pide red, y eso convierte un check determinista en uno intermitente.
const RE_LINK = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g

for (const archivo of listarMarkdown(raiz)) {
  const texto = readFileSync(archivo, 'utf8')

  // Los bloques de código se sacan primero: adentro hay rutas de ejemplo que ⊥ existen a propósito.
  const sinCodigo = texto.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '')

  for (const m of sinCodigo.matchAll(RE_LINK)) {
    const destino = m[1]
    if (/^(https?:|mailto:|#)/.test(destino)) continue

    const [rutaSola] = destino.split('#') // link a una sección de otro archivo
    if (!rutaSola) continue

    // Placeholder de plantilla, ⊥ una ruta: `[texto](image-link)`. Sin `/` ni `.` ⊥ puede
    // ser un archivo. Caso real: los `image-link` del PULL_REQUEST_TEMPLATE.md de un upstream.
    if (!rutaSola.includes('/') && !rutaSola.includes('.')) continue

    const absoluta = resolve(dirname(archivo), decodeURIComponent(rutaSola))
    if (!existsSync(absoluta)) {
      problemas.push({
        tipo: 'link-roto',
        archivo: relative(raiz, archivo).split(sep).join('/'),
        detalle: destino,
      })
    }
  }
}

// ── 2 y 3. Índices en las dos direcciones ─────────────────────────────────────
/**
 * El texto que va desde un encabezado hasta el siguiente del MISMO nivel (o menor).
 * Devuelve '' si el encabezado ⊥ está — y eso ! ser visible: ver dónde se usa.
 */
function recortarSeccion(texto, titulo) {
  const lineas = texto.split('\n')
  const i = lineas.findIndex(
    (l) => /^#{1,6}\s/.test(l) && l.replace(/^#+\s*/, '').trim() === titulo
  )
  if (i === -1) return ''
  const nivel = lineas[i].match(/^#+/)[0].length
  let fin = lineas.length
  for (let j = i + 1; j < lineas.length; j++) {
    const m = lineas[j].match(/^(#{1,6})\s/)
    if (m && m[1].length <= nivel) {
      fin = j
      break
    }
  }
  return lineas.slice(i + 1, fin).join('\n')
}

for (const { carpeta, indice, subcarpetas = false, seccion } of INDICES) {
  const dirAbs = join(raiz, carpeta)
  const indiceAbs = join(raiz, indice)
  if (!existsSync(dirAbs) || !statSync(dirAbs).isDirectory()) {
    // Configurada a mano ∴ ! existir. Ver el comentario de `.verificar-docs.json` arriba.
    if (indicesConfigurados) {
      problemas.push({
        tipo: 'carpeta-inexistente',
        archivo: carpeta,
        detalle: '.verificar-docs.json la nombra y ⊥ está en el disco',
      })
    }
    continue
  }

  if (!existsSync(indiceAbs)) {
    problemas.push({
      tipo: 'indice-faltante',
      archivo: indice,
      detalle: `${carpeta}/ ⊥ tiene índice`,
    })
    continue
  }

  const textoIndice = readFileSync(indiceAbs, 'utf8')
  const nombreIndice = indice.split('/').pop()

  const enDisco = subcarpetas
    ? readdirSync(dirAbs, { withFileTypes: true })
        .filter((e) => e.isDirectory() && !IGNORADAS.has(e.name))
        .map((e) => e.name)
    : readdirSync(dirAbs).filter((f) => f.endsWith('.md') && f !== nombreIndice)

  // 2. archivo en disco que el índice ⊥ nombra
  for (const f of enDisco) {
    if (!textoIndice.includes(f)) {
      problemas.push({
        tipo: 'sin-indexar',
        archivo: `${carpeta}/${f}`,
        detalle: `⊥ figura en ${indice}`,
      })
    }
  }

  /**
   * 3. el índice nombra un .md que ⊥ está.
   *
   * `seccion` acota dónde se busca. Sin eso, un README que ADEMÁS explica cosas se lee entero y
   * cualquier `archivo.md` mencionado al pasar pasa por entrada del índice. Caso real: el README
   * de `investigacion/hallazgos/` tiene una tabla "dónde va cada cosa" cuya primera columna es
   * `TODO.md` — ⊥ es una entrada del índice, es una explicación. Daba 2 fantasmas.
   */
  const textoIndexado = seccion ? recortarSeccion(textoIndice, seccion) : textoIndice

  // Sección configurada que ⊥ está = el recorte da '' = 0 menciones = **verde sin mirar nada**.
  // Alguien renombró el encabezado y el chequeo se apagó solo. ! decirlo.
  if (seccion && textoIndexado.trim() === '') {
    problemas.push({
      tipo: 'seccion-inexistente',
      archivo: indice,
      detalle: `⊥ tiene una sección "${seccion}" (o está vacía) ∴ ⊥ se chequeó qué nombra`,
    })
  }

  const mencionados = new Set(
    subcarpetas
      ? // Solo la PRIMERA columna de la tabla (`| \`x/\` |`). Sin anclar al inicio de fila, la
        // columna "copiar a" —con rutas como `tools/mcp/`— se lee como si nombrara carpetas
        // del índice, y el checker inventa fantasmas.
        [...textoIndexado.matchAll(/^\|\s*`([\w.-]+)\/`/gm)].map((m) => m[1])
      : [
          // Las DOS formas de indexar un archivo, porque las dos se usan:
          //   tabla → | `guia.md` | qué da |          (docs/guides, hallazgos)
          //   lista → - [Título](guia.md) — gancho    (.claude/memory/MEMORY.md)
          // Mirar solo la tabla dejaba los índices de lista sin chequear en esta dirección, y
          // eso ⊥ se nota: siguen en verde.
          ...[...textoIndexado.matchAll(/^\|\s*`?([\w.-]+\.md)`?\s*\|/gm)].map((m) => m[1]),
          ...[...textoIndexado.matchAll(/\]\(([\w.-]+\.md)(?:#[^)]*)?\)/g)].map((m) => m[1]),
        ]
  )
  for (const f of mencionados) {
    if (f === nombreIndice) continue
    if (!enDisco.includes(f)) {
      problemas.push({
        tipo: 'indice-fantasma',
        archivo: indice,
        detalle: `nombra \`${f}\`, que ⊥ existe en ${carpeta}/`,
      })
    }
  }
}

// ── Salida ────────────────────────────────────────────────────────────────────
if (json) {
  console.log(
    JSON.stringify({ ok: problemas.length === 0, total: problemas.length, problemas }, null, 2)
  )
} else if (problemas.length === 0) {
  console.log('✓ Docs OK — links relativos resuelven e índices coinciden con el disco.')
} else {
  console.error(`✗ ${problemas.length} problema(s) en la documentación:\n`)
  const etiquetas = {
    'link-roto': 'Link roto',
    'sin-indexar': 'Sin indexar',
    'indice-fantasma': 'Índice fantasma',
    'indice-faltante': 'Falta índice',
    'carpeta-inexistente': 'Carpeta configurada que ⊥ existe',
    'seccion-inexistente': 'Sección de índice que ⊥ existe',
  }
  for (const p of problemas) {
    console.error(`  [${etiquetas[p.tipo] ?? p.tipo}] ${p.archivo}`)
    console.error(`      ${p.detalle}`)
  }
  console.error('')
}

process.exit(problemas.length === 0 ? 0 : 1)
