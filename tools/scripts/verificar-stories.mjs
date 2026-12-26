#!/usr/bin/env node
/**
 * Abre CADA story del catálogo en un navegador real y falla si alguna revienta.
 *
 * ```bash
 * npm run ladle                              # en otra terminal
 * node tools/scripts/verificar-stories.mjs   # usa LADLE_URL, o http://localhost:61003
 * ```
 *
 * → COPIAR A: `tools/scripts/verificar-stories.mjs`. Pide `@playwright/test` + `npx playwright
 * install chromium`.
 *
 * ## Por qué existe
 *
 * 🔴 Medido en el piloto (2026-09-23): **7 de 76 stories reventaban** —las 6 de un componente por
 * un mock que ⊥ llegaba al consumidor, y una séptima que ⊥ era una story (un `export` que Ladle
 * tomó como tal)— y **⊥ lo sabía nadie**. Aparecían en el sidebar con su nombre, como las demás.
 *
 * ⊥ hay nada que las abra salvo una persona haciendo click, de a una. El typecheck pasa (el
 * código es válido), los tests pasan (⊥ cubren stories), Ladle levanta. Una story rota se ve
 * igual que una sana **hasta que la abrís** — es `guarnold-hub/base-proyectos/docs/principles/chequeos-que-mienten.md` en el
 * catálogo: la lista del sidebar dice «76 stories» y 7 son pantallas de error.
 *
 * ## Qué cuenta como rota
 *
 * Un `pageerror` (una excepción ⊥ atrapada: el render reventó). **⊥** los `console.error`: hay
 * librerías que los usan para avisos (a11y de Radix, flags de React Router) y fallar por eso
 * haría que el gate se apague en una semana. 🔗 el principio: un gate que grita por ruido se ignora.
 *
 * Y «Story not found»: el catálogo lista una story que la app ⊥ puede abrir. Ver abajo por qué
 * esa línea existe — sin ella, el primer mutante de este archivo dio verde.
 *
 * ## ⚠️ Si Ladle ⊥ responde, esto FALLA — ⊥ da verde con 0 stories
 *
 * «0 stories verificadas, 0 rotas» es exactamente el verde mirando el aire que este repo ya pagó
 * cinco veces. Sin catálogo ⊥ hay nada que verificar ∴ se dice, con exit 1.
 */

import { chromium } from '@playwright/test'

const BASE = (process.env.LADLE_URL ?? 'http://localhost:61003').replace(/\/$/, '')
const ESPERA_MS = Number(process.env.STORY_ESPERA_MS ?? 1500)

let meta
try {
  const r = await fetch(`${BASE}/meta.json`)
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  meta = await r.json()
} catch (e) {
  console.error(
    `\n✖ ⊥ pude leer el catálogo en ${BASE}/meta.json (${e.message}).\n\n` +
      `   ¿Está Ladle corriendo? \`npm run ladle\`, o fijá LADLE_URL.\n` +
      `   ⚠️ Un 500 acá suele ser una story que ⊥ se puede ni PARSEAR — p. ej. un\n` +
      `   \`export const { A, B } = …\` desestructurado tira abajo el servidor entero.\n`
  )
  process.exit(1)
}

const ids = Object.keys(meta.stories ?? {})
if (ids.length === 0) {
  console.error(
    `\n✖ El catálogo en ${BASE} ⊥ tiene stories. ⊥ hay nada que verificar — y eso ⊥ es verde.\n`
  )
  process.exit(1)
}

const navegador = await chromium.launch()
const pagina = await navegador.newPage()
const rotas = []

for (const id of ids) {
  const errores = []
  const alError = (e) => errores.push(e.message.split('\n')[0].slice(0, 120))
  pagina.on('pageerror', alError)
  try {
    await pagina.goto(`${BASE}/?story=${encodeURIComponent(id)}&mode=preview`, {
      waitUntil: 'networkidle',
      timeout: 20_000,
    })
    await pagina.waitForTimeout(ESPERA_MS)
    /**
     * 🔴 «Story not found» ⊥ es un `pageerror`: es una página prolija que dice que ⊥ existe. Sin
     * esta línea contaba como SANA. Medido (2026-09-23): el primer mutante de este verificador
     * —una story que tira— dio VERDE, porque Ladle la listaba en `meta.json` pero la app aún ⊥ la
     * tenía (se agregó con el server corriendo) ∴ «not found», cero errores, ✓.
     * Un catálogo que lista algo que ⊥ puede abrir está roto, por la razón que sea.
     */
    if ((await pagina.locator('body').innerText()).includes('Story not found')) {
      errores.push(
        '«Story not found»: el catálogo la lista y la app ⊥ la puede abrir (¿reiniciar Ladle?)'
      )
    }
  } catch (e) {
    errores.push(`⊥ cargó: ${e.message.split('\n')[0]}`)
  }
  pagina.off('pageerror', alError)
  if (errores.length) rotas.push([id, errores[0]])
}

await navegador.close()

if (rotas.length) {
  console.error(`\n✖ ${rotas.length} de ${ids.length} stories revientan al abrirlas:\n`)
  for (const [id, error] of rotas) console.error(`   ${id}\n      ${error}\n`)
  process.exit(1)
}

console.log(`✓ Stories OK — ${ids.length} abiertas en un navegador real, ninguna revienta.`)
