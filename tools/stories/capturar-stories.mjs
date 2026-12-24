#!/usr/bin/env node
/**
 * Captura CADA story del catálogo en PNG, y compara contra una captura anterior.
 *
 * ```bash
 * node tools/scripts/capturar-stories.mjs antes          # guarda .capturas/antes/*.png
 * # … cambio que ⊥ debería alterar nada visible …
 * node tools/scripts/capturar-stories.mjs despues antes  # captura y compara contra `antes`
 * ```
 *
 * Usa LADLE_URL (default http://localhost:61000). Pide `@playwright/test`.
 *
 * ## Para qué
 *
 * Un refactor «que ⊥ cambia nada visible» —mover colores a tokens, renombrar clases— se verifica
 * hoy mirando. Mirar 24 pantallas en 4 estados después de cada cambio ⊥ lo hace nadie, y el
 * cambio que se escapa es el que está en la pantalla que ⊥ se miró.
 *
 * Con todas las páginas en stories, la comparación es barata: misma story, mismo navegador, mismo
 * viewport ⟶ si el CSS resultante es idéntico, el PNG es **byte a byte** idéntico. Cualquier
 * diferencia se lista, y esas —solo esas— se miran.
 *
 * ⚠️ Byte-idéntico es un criterio ESTRICTO a propósito: un color que se va de `#1a1a3e` a
 * `#1a1a3d` ⊥ lo ve un ojo y sí lo ve esto. Si un cambio es intencional, la diferencia es la
 * esperada; si ⊥ lo es, es exactamente lo que había que atrapar.
 */

import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync, existsSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

const [nombre, contra] = process.argv.slice(2)
if (!nombre) {
  console.error('\n✖ Uso: capturar-stories.mjs <nombre> [contra]\n')
  process.exit(1)
}

const BASE = (process.env.LADLE_URL ?? 'http://localhost:61000').replace(/\/$/, '')
const DIR = join('.capturas', nombre)
mkdirSync(DIR, { recursive: true })

const meta = await fetch(`${BASE}/meta.json`)
  .then((r) => r.json())
  .catch(() => null)
const ids = Object.keys(meta?.stories ?? {})
if (ids.length === 0) {
  console.error(`\n✖ ⊥ hay stories en ${BASE}. ⊥ hay nada que capturar — y eso ⊥ es un OK.\n`)
  process.exit(1)
}

const navegador = await chromium.launch()
const pagina = await navegador.newPage({ viewport: { width: 1100, height: 800 } })
for (const id of ids) {
  await pagina.goto(`${BASE}/?story=${encodeURIComponent(id)}&mode=preview`, {
    waitUntil: 'networkidle',
  })
  // Sin animaciones: un spinner o un skeleton pulsando cambia de frame a frame y daría
  // diferencias que ⊥ son del cambio.
  await pagina.addStyleTag({
    content: '*,*::before,*::after{animation:none!important;transition:none!important}',
  })
  await pagina.waitForTimeout(700)
  await pagina.screenshot({ path: join(DIR, `${id}.png`), fullPage: true })
}
await navegador.close()
console.log(`✓ ${ids.length} capturas en ${DIR}`)

if (!contra) process.exit(0)

const hash = (f) => createHash('sha1').update(readFileSync(f)).digest('hex')
const DIR_B = join('.capturas', contra)
const distintas = []
const nuevas = []
for (const f of readdirSync(DIR)) {
  const b = join(DIR_B, f)
  if (!existsSync(b)) nuevas.push(f)
  else if (hash(join(DIR, f)) !== hash(b)) distintas.push(f)
}

if (nuevas.length) console.log(`\n   ${nuevas.length} sin par en «${contra}»: ${nuevas.join(', ')}`)
if (distintas.length) {
  console.error(`\n✖ ${distintas.length} de ${ids.length} capturas cambiaron:\n`)
  for (const f of distintas) console.error(`   ${f}`)
  process.exit(1)
}
console.log(`✓ Idénticas byte a byte a «${contra}»: ${ids.length - nuevas.length} capturas.`)
