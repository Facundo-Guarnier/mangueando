#!/usr/bin/env node
/**
 * verificar-lockfile.mjs — supply chain leyendo el lockfile. Sin red.
 *
 * ## Por qué existe, y por qué ⊥ pide red
 *
 * `verificar-deps.mjs` pregunta "¿alguno de estos paquetes tiene un CVE publicado?" — y para eso
 * ! red y ! que alguien ya haya descubierto el problema. Este pregunta otra cosa, **anterior**:
 * *¿de dónde sale este código y puedo probar que es el mismo mañana?* Eso está entero adentro de
 * `package-lock.json` ∴ es determinista, corre en el pre-commit y ⊥ se pone intermitente.
 * 🔗 misma razón que `tools/seo/verificar-seo.mjs` §"Lo que este script ⊥ hace".
 *
 * La diferencia práctica: un ataque de supply chain **⊥ tiene CVE el día que te toca**. `npm audit`
 * te avisa después; esto se fija en las propiedades que ⊥ dependen de que nadie haya publicado nada.
 *
 * ## Qué falla, y qué sólo se lista
 *
 * FALLA — `resolved` que ⊥ apunta a `registry.npmjs.org` (**dependency confusion**). El lockfile
 * dice literalmente de qué URL se baja cada tarball. Si un paquete con nombre de interno se baja de
 * otro registry, `npm ci` obedece **sin preguntar** y ⊥ hay nada en el `package.json` que lo muestre.
 *
 * FALLA — `integrity` ausente. Sin el hash, `npm ci` ⊥ puede verificar que el tarball es el mismo:
 * el mismo nombre y la misma versión pueden traer otros bytes y el install pasa igual. **Un lockfile
 * sin integrity ⊥ fija nada** — que es lo único que un lockfile hace.
 *
 * LISTA, ⊥ falla — `hasInstallScript: true`. Es código que corre en tu máquina durante el
 * `npm install`, **antes de que ningún CVE exista**: es el momento en que un paquete comprometido
 * ejecuta, ⊥ el momento en que se descubre. ⊥ falla porque son legítimos y necesarios (esbuild
 * baja su binario) ∴ un rojo acá sería permanente, y un rojo permanente se apaga. Se lista para
 * que la lista sea **corta y conocida**: el hallazgo ⊥ es "hay 7", es "ahora hay 8 y ⊥ sé cuál".
 *
 * Medido en el repo piloto: **7** paquetes con install script — `esbuild` ×3, `@swc/core`, `msw`,
 * `fsevents` ×2 — y `npm ci --ignore-scripts` **⊥ rompe el build ni los 236 tests**. ∴ para el CI,
 * donde ⊥ hace falta el binario nativo de nadie, `--ignore-scripts` sale gratis.
 *
 * Uso:
 *   node tools/scripts/verificar-lockfile.mjs [package-lock.json]
 */
import { readFileSync, existsSync } from 'node:fs'

const archivo = process.argv[2] ?? 'package-lock.json'

/**
 * 🔗 `guarnold-hub/base-proyectos/docs/principles/chequeos-que-mienten.md` regla 2: "el input ⊥ está" es FALLA, ⊥ skip.
 * Un lockfile ausente ⊥ es un lockfile limpio — es un repo que instala lo que quiera cada vez,
 * que es peor que cualquier hallazgo de acá abajo.
 */
if (!existsSync(archivo)) {
  console.error(`\n✖ ⊥ encuentro ${archivo}.`)
  console.error('  Sin lockfile ⊥ hay nada que verificar, y **eso ya es el problema**: cada')
  console.error('  `npm install` puede resolver versiones distintas de las que probaste.')
  console.error(
    '  Pasale la ruta:  node tools/scripts/verificar-lockfile.mjs ruta/package-lock.json\n'
  )
  process.exit(1)
}

let lock
try {
  lock = JSON.parse(readFileSync(archivo, 'utf8'))
} catch (error) {
  console.error(`\n✖ ${archivo} ⊥ se puede parsear: ${error.message}`)
  console.error('  Un lockfile roto ⊥ se reporta como "sin problemas": ⊥ se pudo mirar nada.\n')
  process.exit(1)
}

/**
 * ⚠️ `packages` existe desde lockfileVersion 2. En la v1 sólo hay `dependencies`, con otra forma y
 * SIN `hasInstallScript` ∴ este script ⊥ puede hacer su trabajo ahí. Salir 1 diciéndolo es el
 * único final honesto: recorrer `dependencies` a medias imprimiría un ✓ que ⊥ cubre los scripts.
 */
const paquetes = lock.packages
if (!paquetes || typeof paquetes !== 'object') {
  console.error(
    `\n✖ ${archivo} ⊥ tiene la clave \`packages\` (lockfileVersion ${lock.lockfileVersion ?? '?'}).`
  )
  console.error(
    '  Hace falta v2 o v3. Regeneralo con una npm moderna:  rm package-lock.json && npm i\n'
  )
  process.exit(1)
}

const REGISTRY_OK = /^https:\/\/registry\.npmjs\.org\//

const foraneos = []
const sinIntegrity = []
const conScript = []
let verificados = 0

for (const [ruta, info] of Object.entries(paquetes)) {
  // La entrada `""` es el proyecto mismo, ⊥ una dependencia: ⊥ tiene tarball que verificar.
  if (ruta === '') continue

  /**
   * `link: true` es un symlink a un workspace del propio repo: el código ya está en el repo ∴ ⊥
   * hay `resolved` ni `integrity` que exigir, y pedírselos sería un rojo imposible de arreglar.
   * El paquete real aparece aparte con su propia entrada, y ESA sí se verifica.
   */
  if (info.link) continue

  /**
   * `inBundle: true` ⊥ es un paquete aparte: viaja DENTRO del tarball de su padre (`bundleDependencies`),
   * que sí lleva `resolved` e `integrity` y se verifica en su propia entrada. npm ⊥ escribe `resolved`
   * para ellos por diseño (ej. `@tailwindcss/oxide-wasm32-wasi`, que trae su runtime wasm empaquetado).
   */
  if (info.inBundle) continue

  const nombre = ruta.replace(/^node_modules\//, '').replace(/\/node_modules\//g, ' › ')

  verificados++

  if (!info.resolved) {
    /**
     * Sin `resolved` ⊥ se sabe de dónde salió el tarball. En v3 esto ⊥ es normal para una dep
     * publicada ∴ se reporta junto a las foráneas: el riesgo es el mismo, "⊥ sé el origen".
     */
    foraneos.push(`${nombre} — sin \`resolved\`: ⊥ hay forma de saber de qué registry se bajó`)
  } else if (!REGISTRY_OK.test(info.resolved)) {
    foraneos.push(`${nombre}\n     ${info.resolved}`)
  }

  if (!info.integrity) {
    /**
     * Un tarball de git o una ruta local ⊥ llevan integrity por diseño — pero eso ⊥ los hace
     * seguros: significa que ⊥ están fijados por hash. Se reporta igual, con el origen a la vista
     * para que la decisión sea explícita en vez de silenciosa.
     */
    sinIntegrity.push(`${nombre}${info.resolved ? `\n     ${info.resolved}` : ''}`)
  }

  if (info.hasInstallScript) conScript.push(nombre)
}

/**
 * 🔗 regla 1: contar lo verificado. Si el lockfile parseó pero ⊥ tenía paquetes, el resultado
 * "0 problemas" es indistinguible de "0 mirados" ∴ ! ser rojo.
 */
if (verificados === 0) {
  console.error(`\n✖ ${archivo} parseó pero ⊥ tiene ni una dependencia que verificar.`)
  console.error('  0 problemas sobre 0 revisados ⊥ es un ✓: el chequeo ⊥ miró nada.\n')
  process.exit(1)
}

// ── Los install scripts se LISTAN siempre, haya o ⊥ haya problemas ───────────
if (conScript.length > 0) {
  console.log(`⚠️  ${conScript.length} paquete(s) con install script:`)
  for (const p of conScript) console.log(`    • ${p}`)
  console.log('    Esto es código que corre en tu máquina durante el `npm install`, **antes** de')
  console.log('    que ningún CVE se publique. ⊥ es un hallazgo: es la lista que ! conocer, para')
  console.log('    que el día que crezca se note.')
  console.log(
    '    En CI:  npm ci --ignore-scripts  (medido en el piloto: ⊥ rompe build ni tests)\n'
  )
}

const problemas = []

if (foraneos.length > 0) {
  problemas.push(
    `${foraneos.length} paquete(s) que ⊥ vienen de registry.npmjs.org:\n` +
      foraneos.map((f) => `     ${f}`).join('\n') +
      '\n     **Dependency confusion**: `npm ci` se baja de la URL que dice el lockfile, sin\n' +
      '     preguntar y sin que se vea en el `package.json`. Si ⊥ pusiste vos ese registry a\n' +
      '     propósito, esa línea es el ataque entero.'
  )
}

if (sinIntegrity.length > 0) {
  problemas.push(
    `${sinIntegrity.length} paquete(s) sin \`integrity\`:\n` +
      sinIntegrity.map((s) => `     ${s}`).join('\n') +
      '\n     Sin el hash ⊥ hay forma de saber si el tarball de mañana es el de hoy: mismo nombre,\n' +
      '     misma versión, otros bytes, y el install pasa igual. Un lockfile sin integrity ⊥ fija\n' +
      '     nada — que es lo único que un lockfile hace.'
  )
}

if (problemas.length > 0) {
  console.error(`\n✖ ${archivo} — ${problemas.length} problema(s) sobre ${verificados} paquetes:\n`)
  for (const p of problemas) console.error(`   • ${p}\n`)
  console.error(
    '   Esto ⊥ es una vuln con CVE: es de dónde sale el código y si se puede probar que'
  )
  console.error('   ⊥ cambió. Un ataque de supply chain ⊥ tiene CVE el día que te toca.\n')
  process.exit(1)
}

console.log(`✓ Lockfile OK — ${verificados} paquetes: todos de registry.npmjs.org y con integrity.`)
console.log(
  '  ⚠️ Esto verifica ORIGEN e INMUTABILIDAD, ⊥ que el código sea bueno. Un paquete puede'
)
console.log('     venir del registry oficial, con su hash intacto, y ser malicioso desde el día 1.')
