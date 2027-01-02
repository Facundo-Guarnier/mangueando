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
 * FALLA — el lockfile ⊥ coincide con los `package.json` del repo, o una dependencia bloqueada ⊥ está o ⊥
 * cumple el rango que pide quien la usa (contando `overrides`). Pasa al resolver a mano un merge del lockfile
 * o al editar `package.json` sin correr `npm install`. Ver «Coherencia» más abajo.
 *
 * ### ⊥ es lo mismo que `npm ci`
 *
 * Lo que `npm ci` rechaza por «not in sync» tiene que dar rojo acá, salvo lo del último párrafo. Al revés
 * ⊥: esto es MÁS ESTRICTO, y da rojo con lockfiles que `npm ci` instala. Medido con `npm ci
 * --dry-run` (npm 11.4.2, 2026-12-31) sobre lockfiles reales rotos a propósito:
 *
 * - Un rango editado en `package.json` que la versión bloqueada todavía cumple (`^6.4.6` → `^6.0.0`), o una
 *   dependencia sacada: `npm ci` instala lo mismo, pero el lockfile quedó viejo y el próximo `npm install`
 *   lo reescribe adentro de otro cambio. Se arregla corriendo `npm install` ahora.
 * - Una versión fuera de rango que `npm ci` ⊥ controla: los binarios opcionales de otro sistema operativo, y
 *   algunas copias que reubica sin comparar. Instala igual, una versión que nadie pidió.
 * - Un `override` nuevo que otra copia ya cumple (con `npm install` queda al día), o en un repo con workspaces:
 *   ahí tampoco lo aplica `npm install` sobre el lockfile viejo, hay que borrarlo y generarlo de nuevo.
 * - El origen y el `integrity`: `npm ci` acepta cualquier registry.
 *
 * Y lo que esto ⊥ puede saber sin red: si un peer fuera de rango de un paquete INDIRECTO frena a npm depende
 * de qué versiones hay publicadas. Se sigue su regla y, si parece tolerado, se LISTA: si `npm ci` falla y
 * acá da verde, lo primero que hay que mirar es esa lista.
 * Tampoco compara lo que se pide por git o por URL: comprueba que esté, y la salida dice cuántos son.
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
 *
 * El `package.json` y el `.npmrc` se leen de la carpeta del lockfile.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'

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

/**
 * Las carpetas del propio repo (workspaces y `file:`): entran por un `link: true` que las señala y viven
 * fuera de `node_modules`. Su código ya está en el repo ∴ ⊥ tienen `resolved` ni `integrity` que exigir, y
 * pedírselos daba rojo en todo repo con workspaces. Sin un link que la señale, la excepción ⊥ corre.
 */
const locales = new Set(
  Object.values(paquetes)
    .filter((info) => info.link && info.resolved in paquetes)
    .map((info) => info.resolved)
    .filter((ruta) => ruta !== '' && !ruta.split('/').includes('node_modules'))
)

for (const [ruta, info] of Object.entries(paquetes)) {
  // La entrada `""` es el proyecto mismo, ⊥ una dependencia: ⊥ tiene tarball que verificar.
  if (ruta === '') continue

  if (locales.has(ruta)) continue

  const nombre = ruta.replace(/^node_modules\//, '').replace(/\/node_modules\//g, ' › ')

  /**
   * `link: true` es un symlink a una carpeta del repo: ⊥ baja nada, y la carpeta tiene su propia entrada
   * (arriba). Si esa entrada ⊥ está, `npm ci` corta con EMISSINGTARGET.
   */
  if (info.link) {
    if (!(info.resolved in paquetes))
      foraneos.push(`${nombre} — enlaza a ${info.resolved}, que ⊥ está en el lockfile`)
    continue
  }

  /**
   * `inBundle: true` = viene ADENTRO del tarball de otro paquete (`bundleDependencies`): npm ⊥ lo
   * baja por separado ∴ ⊥ tiene `resolved` ni `integrity` propios, por diseño. Lo cubre el hash del
   * paquete que lo trae ∴ se verifica ESE (el ancestro más cercano que ⊥ sea bundle) y, si está
   * bien, este queda cubierto. Medido 2026-10-11: Dependabot regeneró el lockfile con los 6 bundles
   * de `@tailwindcss/oxide-wasm32-wasi` y el CI dio 12 "problemas" que ⊥ se podían arreglar.
   */
  if (info.inBundle) {
    let dueno = ruta
    do dueno = dueno.slice(0, Math.max(0, dueno.lastIndexOf('/node_modules/')))
    while (paquetes[dueno]?.inBundle && dueno.includes('/node_modules/'))
    const d = paquetes[dueno]
    if (d && d.integrity && d.resolved && REGISTRY_OK.test(d.resolved) && !d.inBundle) continue
    // El dueño ⊥ está verificable → se reporta este con el resto, sin excepción.
  }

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
 * ## Coherencia: el lockfile contra `package.json` y contra sí mismo
 *
 * `npm ls --package-lock-only --all` mira algo parecido y ⊥ sirve de gate: tarda entre 13 y 60 s por repo
 * (medido 2026-12-31) y da rojo por peers en repos que instalan bien. Tampoco se importa `semver`: llega
 * de rebote por otras dependencias y nada garantiza que esté ∴ los rangos se resuelven acá, con las
 * mismas reglas (`^`, `~`, `x`, `a - b`, `||`, prereleases).
 *
 * Es una pieza cada vez: rangos, `overrides`, workspaces, y con eso cada pedido contra lo que hay. Donde npm
 * tiene su propia regla se copió la suya (`@npmcli/arborist`, `edge.js` y `can-place-dep.js`).
 *
 * Lo que ⊥ es un rango (un tag como `latest`, git, una URL, `file:`) solo se comprueba que ESTÉ, y se
 * cuenta aparte en la salida: ⊥ se da por verificado.
 */
const PARCIAL =
  /^(<=|>=|<|>|=|\^|~>|~)?[v=]*(\d+|[xX*])(?:\.(\d+|[xX*])(?:\.(\d+|[xX*])(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?)?)?$/

/** `[mayor, menor, parche, prerelease[]]`, o `null` si ⊥ es una versión completa. */
function leerVersion(texto) {
  const m = PARCIAL.exec(String(texto).trim())
  if (!m || m[1] || [m[2], m[3], m[4]].some((n) => n === undefined || /[xX*]/.test(n))) return null
  return [Number(m[2]), Number(m[3]), Number(m[4]), m[5] ? m[5].split('.') : []]
}

function compararPre(a, b) {
  // Sin prerelease es MAYOR que con: 1.0.0 > 1.0.0-rc.
  if (a.length === 0 || b.length === 0) return Math.sign(b.length - a.length)
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] === undefined) return -1
    if (b[i] === undefined) return 1
    if (a[i] === b[i]) continue
    const [na, nb] = [/^\d+$/.test(a[i]), /^\d+$/.test(b[i])]
    if (na && nb) return Math.sign(Number(a[i]) - Number(b[i]))
    if (na !== nb) return na ? -1 : 1
    return a[i] < b[i] ? -1 : 1
  }
  return 0
}

function comparar(a, b) {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return Math.sign(a[i] - b[i])
  return compararPre(a[3], b[3])
}

const CUMPLE = {
  '<': (c) => c < 0,
  '<=': (c) => c <= 0,
  '>': (c) => c > 0,
  '>=': (c) => c >= 0,
  '=': (c) => c === 0,
}
const NINGUNA = [['<', [0, 0, 0, ['0']]]]

/** Un término (`^1.2`, `>=3`, `1.x`) como lista de comparadores; `null` si ⊥ es semver. */
function leerTermino(termino) {
  const m = PARCIAL.exec(termino)
  if (!m) return null
  const op = m[1] === '~>' ? '~' : (m[1] ?? '=')
  // Desde la primera `x` en adelante ⊥ hay número: `1.x.3` es `1.x`.
  const partes = [m[2], m[3], m[4]]
  const corte = partes.findIndex((n) => n === undefined || /[xX*]/.test(n))
  const fijas = corte === -1 ? 3 : corte
  const [M, n, p] = partes.map((v, i) => (i < fijas ? Number(v) : 0))
  const desde = [M, n, p, fijas === 3 && m[5] ? m[5].split('.') : []]
  const siguienteMayor = [M + 1, 0, 0, ['0']]
  const siguienteMenor = [M, n + 1, 0, ['0']]

  if (fijas === 0) return op === '<' || op === '>' ? NINGUNA : []
  if (op === '^') {
    let hasta = siguienteMayor
    if (M === 0 && fijas > 1) hasta = n > 0 || fijas === 2 ? siguienteMenor : [0, 0, p + 1, ['0']]
    return [
      ['>=', desde],
      ['<', hasta],
    ]
  }
  // Con la versión incompleta, el rango habla del bloque entero: `>1.2` es `>=1.3.0`.
  const despues = fijas === 1 ? siguienteMayor : siguienteMenor
  const bloque = [
    ['>=', desde],
    ['<', despues],
  ]
  if (op === '~') return bloque
  if (fijas === 3) return [[op, desde]]
  if (op === '>') return [['>=', [...despues.slice(0, 3), []]]]
  if (op === '>=') return [['>=', desde]]
  if (op === '<') return [['<', [M, n, p, ['0']]]]
  if (op === '<=') return [['<', despues]]
  return bloque
}

function leerAlternativa(texto) {
  const guion = /^(\S+)\s+-\s+(\S+)$/.exec(texto)
  const terminos = guion
    ? [`>=${guion[1]}`, `<=${guion[2]}`]
    : texto
        .replace(/(<=|>=|<|>|=|\^|~>|~)\s+/g, '$1')
        .split(/\s+/)
        .filter(Boolean)
  const comparadores = terminos.map(leerTermino)
  return comparadores.includes(null) ? null : comparadores.flat()
}

/** `true`/`false`, o `null` si el rango o la versión ⊥ son semver y ⊥ se puede opinar. */
function cumpleRango(version, rango) {
  if (rango.trim() === '' || rango.trim() === '*') return true
  const v = leerVersion(version)
  // Como en semver, una alternativa ilegible se descarta sola: `>=3 || insiders` vale por el `>=3`.
  const alternativas = rango
    .split('||')
    .map((a) => leerAlternativa(a.trim()))
    .filter((a) => a !== null)
  if (!v || alternativas.length === 0) return null
  return alternativas.some(
    (comparadores) =>
      comparadores.every(([op, ref]) => CUMPLE[op](comparar(v, ref))) &&
      // Una prerelease solo entra si el rango nombra una prerelease de esa misma versión.
      (v[3].length === 0 ||
        comparadores.some(([, r]) => r[3].length > 0 && [0, 1, 2].every((i) => r[i] === v[i])))
  )
}

/**
 * ¿Hay alguna versión que cumpla los dos rangos? `null` si alguno ⊥ es semver. Alcanza con mirar que
 * ningún piso quede por encima de un techo.
 */
function seCruzan(rangoA, rangoB) {
  const leer = (rango) =>
    rango
      .split('||')
      .map((a) => leerAlternativa(a.trim()))
      .filter((a) => a !== null)
  const [as, bs] = [leer(rangoA), leer(rangoB)]
  if (as.length === 0 || bs.length === 0) return null
  const posible = (comparadores) => {
    const pisos = [['>=', [0, 0, 0, ['0']]], ...comparadores.filter(([op]) => !op.startsWith('<'))]
    const techos = comparadores.filter(([op]) => !op.startsWith('>'))
    return pisos.every(([opPiso, piso]) =>
      techos.every(([opTecho, techo]) => {
        const c = comparar(piso, techo)
        return c < 0 || (c === 0 && opPiso !== '>' && opTecho !== '<')
      })
    )
  }
  return as.some((a) => bs.some((b) => posible([...a, ...b])))
}

/** `npm:otro@^1.0.0` instala otro paquete con este nombre: el rango es lo que viene después. */
function rangoDe(pedido) {
  const alias = /^npm:(@?[^@]+)(?:@(.*))?$/.exec(pedido)
  return alias ? (alias[2] ?? '') : pedido
}

/**
 * La ruta de la entrada que Node encontraría al importar `nombre` desde `ruta`: sube de carpeta en
 * carpeta. Desde afuera del repo (`../otro`) ⊥ se llega a los `node_modules` de adentro.
 */
function resolver(ruta, nombre) {
  const tramos = ruta === '' ? [] : ruta.split('/')
  for (let i = tramos.length; i >= (tramos[0] === '..' ? 1 : 0); i--) {
    if (i > 0 && tramos[i - 1] === 'node_modules') continue
    const encontrada = [...tramos.slice(0, i), 'node_modules', nombre].join('/')
    const entrada = paquetes[encontrada]
    if (entrada) return entrada.link && paquetes[entrada.resolved] ? entrada.resolved : encontrada
  }
  return null
}

/**
 * ### `overrides`
 *
 * Se leen como npm (`@npmcli/arborist`, `override-set.js`): cada regla vale para lo que cuelga del paquete
 * que la contiene, y adentro de una rama siguen valiendo las de más arriba salvo que la rama las pise.
 * `clave@rango` limita la regla a quien pide algo que se cruza con ese rango. Antes un nombre pisado en
 * cualquier rama se dejaba de mirar en TODO el árbol, y un `react` viejo pasaba por verde.
 */
function leerRegla(valor, padre = null, clave = '') {
  const contenido = typeof valor === 'string' ? { '.': valor } : (valor ?? {})
  const [, nombre, filtro] = /^(@?[^@]+)(?:@(.*))?$/.exec(clave) ?? []
  const regla = { padre, clave, nombre, filtro: filtro || '*' }
  regla.valor = contenido['.'] || regla.filtro
  regla.hijas = Object.entries(contenido)
    .filter(([k]) => k !== '.')
    .map(([k, v]) => leerRegla(v, regla, k))
  return regla
}

/** Las reglas que valen adentro de una rama, de la más específica a la más general. */
function reglasVigentes(rama) {
  const vigentes = new Map()
  for (let r = rama; r; r = r.padre)
    for (const regla of r.padre ? [...r.hijas, r] : r.hijas)
      if (!vigentes.has(regla.clave)) vigentes.set(regla.clave, regla)
  return [...vigentes.values()]
}

const ES_GIT = /^(git[+:@]|github:|gitlab:|bitbucket:|[^@/:]+\/[^/:]+$)/

/** La regla que le toca a un pedido; si ninguna lo nombra, sigue en la misma rama. */
function reglaPara(rama, nombre, pedido) {
  const regla = reglasVigentes(rama).find((r) => {
    if (r.nombre !== nombre) return false
    if (r.filtro === '*') return true
    return seCruzan(rangoDe(pedido), r.filtro) ?? !ES_GIT.test(pedido)
  })
  return regla ?? rama
}

const contiene = (general, especifica) => {
  for (let r = especifica; r; r = r.padre) if (r === general) return true
  return false
}

const carpeta = dirname(archivo)
const rutaManifiesto = join(carpeta, 'package.json')
let manifiesto
try {
  manifiesto = JSON.parse(readFileSync(rutaManifiesto, 'utf8'))
} catch (error) {
  console.error(`\n✖ ⊥ puedo leer ${rutaManifiesto}: ${error.message}`)
  console.error('  Sin él ⊥ se puede saber si el lockfile está al día, y `npm ci` tampoco corre.\n')
  process.exit(1)
}

const npmrc = join(carpeta, '.npmrc')
// Con `legacy-peer-deps` npm ⊥ instala ni controla los peers ∴ acá tampoco se miran.
const sinPeers =
  existsSync(npmrc) && /^\s*legacy-peer-deps\s*=\s*true\s*$/m.test(readFileSync(npmrc, 'utf8'))

// ── 1. Lo que pide cada `package.json` del repo contra lo que el lockfile anotó que pedía ──
const desfasados = []
/** Todo lo que se pide, por nombre. Si se repite entre secciones vale la última, en el orden de npm. */
const pedidas = (m) => ({
  ...m?.peerDependencies,
  ...m?.dependencies,
  ...m?.optionalDependencies,
  ...m?.devDependencies,
})

function compararPedidas(real, anotado, donde = '') {
  const [enReal, enLock] = [pedidas(real), pedidas(anotado)]
  for (const nombre of new Set([...Object.keys(enReal), ...Object.keys(enLock)])) {
    const [a, b] = [enReal[nombre], enLock[nombre]]
    if (a !== b)
      desfasados.push(
        `${nombre} — ${donde}package.json: ${a ?? '⊥ está'} · lockfile: ${b ?? '⊥ está'}`
      )
  }
}
compararPedidas(manifiesto, paquetes[''])

/**
 * ### Workspaces
 *
 * Cada carpeta que nombra `workspaces` tiene que estar enlazada en el lockfile, y su `package.json` coincidir
 * con lo anotado: `npm ci` lee los archivos de verdad, ⊥ la copia del lockfile.
 */
function patronARegex(patron) {
  const piezas = { '**/': '(?:.*/)?', '**': '.*', '*': '[^/]*', '?': '[^/]' }
  const cuerpo = patron.replace(/\*\*\/|\*\*|[*?]|\{[^{}]*\}|[.+^$()|[\]\\{}]/g, (p) => {
    if (p in piezas) return piezas[p]
    if (p.length === 1) return `\\${p}`
    return `(?:${p.slice(1, -1).split(',').map(patronEscapado).join('|')})`
  })
  return new RegExp(`^${cuerpo}$`)
}
function patronEscapado(texto) {
  return texto.replace(/[.+^$()|[\]\\{}]/g, '\\$&').replace(/\*/g, '[^/]*')
}

function subcarpetas(base = '') {
  return readdirSync(join(carpeta, base), { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name !== 'node_modules' && !e.name.startsWith('.'))
    .flatMap((e) => {
      const ruta = base ? `${base}/${e.name}` : e.name
      return [ruta, ...subcarpetas(ruta)]
    })
}

function carpetasDeWorkspaces() {
  const declarados = manifiesto.workspaces?.packages ?? manifiesto.workspaces ?? []
  if (declarados.length === 0) return []
  const patrones = declarados.map((p) => ({
    excluye: p.startsWith('!'),
    texto: p.replace(/^!?(\.?\/+)?/, '').replace(/\/+$/, ''),
  }))
  const candidatas = new Set([...subcarpetas(), ...patrones.map((p) => p.texto)])
  return [...candidatas].filter((ruta) => {
    // Gana el último patrón que la nombra: así se puede volver a incluir algo ya excluido.
    const ultimo = patrones.findLast((p) => patronARegex(p.texto).test(ruta))
    return ultimo && !ultimo.excluye && existsSync(join(carpeta, ruta, 'package.json'))
  })
}

/** El `package.json` de una carpeta del repo, o `null` si ⊥ está o ⊥ se lee (npm cae en lo anotado). */
function manifiestoDe(ruta) {
  try {
    return JSON.parse(readFileSync(join(carpeta, ruta, 'package.json'), 'utf8'))
  } catch {
    return null
  }
}

const deWorkspace = new Map()
for (const ruta of carpetasDeWorkspaces()) {
  const nombre = manifiestoDe(ruta)?.name ?? ruta.split('/').pop()
  deWorkspace.set(nombre, ruta)
  if (paquetes[`node_modules/${nombre}`]?.resolved !== ruta || !locales.has(ruta))
    desfasados.push(`${nombre} — workspace en ${ruta} · lockfile: ⊥ está enlazado`)
}
for (const ruta of locales) {
  const real = manifiestoDe(ruta)
  if (!real) continue
  compararPedidas(real, paquetes[ruta], `${ruta}/`)
  paquetes[ruta].version = real.version
}

// ── 2. Cada dependencia contra el rango de quien la usa ──────────────────────
const incumplidos = []
/** Peers fuera de rango que npm deja pasar con un aviso. Se listan, ⊥ fallan. */
const peersTolerados = []
let rangos = 0
let sinOpinar = 0

const esPeer = (p) => p.tipo.startsWith('peer')
const esDelRepo = (ruta) => ruta === '' || locales.has(ruta)

/**
 * Lo que pide un paquete, una sola vez por nombre y con la precedencia de npm: opcional > normal > peer. Las
 * `devDependencies` solo cuentan en los paquetes del repo. Lo que viaja en `bundleDependencies` ⊥ se
 * mira: npm toma lo que traiga el tarball.
 */
function pedidosDe(ruta, info) {
  const propio = esDelRepo(ruta)
  const pedidos = new Map()
  const sumar = (deps, tipoDe) => {
    for (const [nombre, pedido] of Object.entries(deps ?? {}))
      pedidos.set(nombre, { ruta, nombre, pedido, tipo: tipoDe(nombre) })
  }
  if (!sinPeers)
    sumar(info.peerDependencies, (n) =>
      info.peerDependenciesMeta?.[n]?.optional ? 'peerOpcional' : 'peer'
    )
  sumar(info.dependencies, () => 'normal')
  sumar(info.optionalDependencies, () => 'opcional')
  if (propio) sumar(info.devDependencies, () => 'normal')
  if (!propio && Array.isArray(info.bundleDependencies))
    for (const nombre of info.bundleDependencies) pedidos.delete(nombre)
  return [...pedidos.values()].map((p) => ({ ...p, destino: resolver(ruta, p.nombre) }))
}

const pedidosPorRuta = new Map()
const pedidosA = new Map()
for (const [ruta, info] of Object.entries(paquetes)) {
  if (info.link) continue
  const pedidos = pedidosDe(ruta, info)
  pedidosPorRuta.set(ruta, pedidos)
  for (const p of pedidos) pedidosA.set(p.destino, [...(pedidosA.get(p.destino) ?? []), p])
}

/**
 * En qué ramas de `overrides` cae cada paquete, bajando desde la raíz. Si llega por una rama y por otra más
 * específica vale la específica; si son ramas que ⊥ se contienen, npm se queda con una sin avisar cuál ∴
 * se guardan las dos y alcanza con cumplir una.
 */
const raizReglas = leerRegla(manifiesto.overrides)
// Los workspaces cuelgan de la raíz aunque ninguna dependencia los nombre.
const pendientes = ['', ...locales]
const ramas = new Map(pendientes.map((ruta) => [ruta, [raizReglas]]))
while (raizReglas.hijas.length > 0 && pendientes.length > 0) {
  const ruta = pendientes.pop()
  for (const { nombre, pedido, destino } of pedidosPorRuta.get(ruta) ?? []) {
    if (destino === null) continue
    for (const rama of ramas.get(ruta)) {
      const nueva = reglaPara(rama, nombre, pedido)
      const actuales = ramas.get(destino) ?? []
      if (actuales.some((r) => contiene(nueva, r))) continue
      ramas.set(destino, [...actuales.filter((r) => !contiene(r, nueva)), nueva])
      pendientes.push(destino)
    }
  }
}

/** El rango que impone una regla. `$nombre` es «lo que pida el package.json para ese paquete». */
function valorDe(regla, pedido, ruta) {
  if (regla.valor === '*') return pedido
  if (!regla.valor.startsWith('$')) return regla.valor
  const ref = regla.valor.slice(1)
  for (const m of [manifiesto, paquetes[ruta]])
    for (const seccion of [
      'devDependencies',
      'optionalDependencies',
      'dependencies',
      'peerDependencies',
    ])
      if (m[seccion]?.[ref]) return m[seccion][ref]
  return null
}

/** Mira un pedido en UNA rama de overrides: qué está mal, `''` si está bien, `null` si ⊥ se puede opinar. */
function problemaEnRama({ ruta, nombre, pedido, destino }, rama) {
  const instalada = paquetes[destino]
  const trae = `el lockfile trae ${instalada.version ?? 'algo sin versión'}`
  const cumple = (rango) => cumpleRango(instalada.version ?? '', rangoDe(rango))
  const segun = (resultado, texto) => (resultado === null ? null : resultado ? '' : texto)
  const regla = reglaPara(rama, nombre, pedido)
  // npm ⊥ pisa lo que viaja adentro de otro tarball.
  if (regla.nombre !== nombre || instalada.inBundle) return segun(cumple(pedido), trae)

  const impuesto = valorDe(regla, pedido, ruta)
  if (impuesto === null) return `\`overrides\` lo ata a ${regla.valor}, que ⊥ está en package.json`
  // `npm ci` corta con EOVERRIDE: una dependencia directa se cambia en package.json, ⊥ con un override.
  if (ruta === '' && impuesto !== pedido) return `\`overrides\` pide ${impuesto}`
  const conOverride = cumple(impuesto)
  if (conOverride !== false) return segun(conOverride, '')
  // Fuera del override solo vale si cumple lo publicado y la regla ⊥ hablaba de esta versión.
  if (cumple(pedido) && cumple(regla.filtro) === false) return ''
  return `\`overrides\` lo lleva a ${impuesto}, y ${trae}`
}

function problemaDe(p) {
  const { ruta, nombre, tipo, destino } = p
  if (destino === null) {
    if (tipo === 'peerOpcional') return ''
    // Una opcional indirecta que falta es la de otro sistema operativo; una del propio repo npm la exige.
    if (tipo === 'opcional' && !esDelRepo(ruta)) return ''
    return '⊥ está en el lockfile'
  }
  if (esPeer(p) && ruta.includes('node_modules/') && destino.startsWith(`${ruta}/`))
    return `está adentro de ${nombreDe(ruta)}: un peer va al lado, ⊥ adentro`
  const porRama = (ramas.get(ruta) ?? [raizReglas]).map((rama) => problemaEnRama(p, rama))
  if (porRama.includes('')) return ''
  return porRama.includes(null) ? null : porRama[0]
}

function nombreDe(ruta) {
  return ruta === '' ? 'package.json' : ruta.replace(/^(?:.*\/)?node_modules\//, '')
}

/** La carpeta más honda donde podría ir la copia que usa `ruta`: un peer ⊥ va adentro de quien lo pide. */
function dondeIria(ruta, nombre) {
  const suyo = pedidosPorRuta.get(ruta)?.find((p) => p.nombre === nombre)
  if (ruta === '' || !suyo || !esPeer(suyo)) return ruta
  return dondeIria(ruta.slice(0, Math.max(0, ruta.lastIndexOf('node_modules/') - 1)), nombre)
}

/** Quién metió este pedido en el árbol: por un peer se sube a quien instaló al que lo pide. */
function entradas(p, vistas = new Set()) {
  if (!esPeer(p) || p.ruta === '') return [p]
  if (vistas.has(p.ruta)) return []
  vistas.add(p.ruta)
  return (pedidosA.get(p.ruta) ?? []).flatMap((q) => entradas(q, vistas))
}

/**
 * Un peer fuera de rango npm lo deja pasar, con un aviso, SOLO si viene de un paquete indirecto y cambiarlo
 * rompería a otro que ⊥ puede tener su propia copia; varios repos sanos viven así (React 19 con un
 * paquete que declara hasta el 18). Si lo pide algo que el repo instala directo es `ERESOLVE`, y si ⊥ rompe
 * a nadie `npm ci` quiere poner otra versión y da «out of sync».
 */
function esPeerTolerado(p) {
  const { ruta, nombre, pedido, destino } = p
  if (!esPeer(p) || destino === null || destino.startsWith(`${ruta}/`)) return false
  if (entradas(p).some((e) => esDelRepo(e.ruta))) return false
  const donde = dondeIria(ruta, nombre)
  const adentro = (r) => donde === '' || r === donde || r.startsWith(`${donde}/`)
  const hayCopia = destino === `${donde ? `${donde}/` : ''}node_modules/${nombre}`
  const atado = (e) => !adentro(e.ruta) || dondeIria(e.ruta, nombre) === donde
  return pedidosA
    .get(destino)
    .some(
      (otro) =>
        adentro(otro.ruta) &&
        seCruzan(rangoDe(otro.pedido), rangoDe(pedido)) === false &&
        (!hayCopia || entradas(otro).some(atado))
    )
}

for (const pedidos of pedidosPorRuta.values())
  for (const p of pedidos) {
    const mal = problemaDe(p)
    if (p.destino !== null && mal === null) sinOpinar++
    else if (p.destino !== null) rangos++
    if (!mal) continue
    const destinoDe = esPeerTolerado(p) ? peersTolerados : incumplidos
    destinoDe.push(`${nombreDe(p.ruta)} pide ${p.nombre}@${p.pedido} y ${mal}`)
  }

/**
 * 🔗 regla 1: contar lo verificado. Si el lockfile parseó pero ⊥ tenía paquetes, el resultado
 * "0 problemas" es indistinguible de "0 mirados" ∴ ! ser rojo.
 */
if (verificados + locales.size === 0) {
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

/** Un lockfile viejo puede dar cientos de líneas iguales: con las primeras alcanza para entenderlo. */
const primeras = (lista) =>
  lista
    .slice(0, 20)
    .map((l) => `     ${l}`)
    .join('\n') + (lista.length > 20 ? `\n     … y ${lista.length - 20} más` : '')

if (peersTolerados.length > 0) {
  console.log(
    `⚠️  ${peersTolerados.length} peer(s) fuera de rango en paquetes indirectos (npm avisa e instala igual):`
  )
  console.log(`${primeras(peersTolerados)}\n`)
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

if (desfasados.length > 0) {
  problemas.push(
    `${desfasados.length} dependencia(s) que ⊥ coinciden entre package.json y el lockfile:\n` +
      primeras(desfasados) +
      '\n     Se regenera con `npm install`, ⊥ editando el lockfile a mano. `npm ci` puede aceptarlo igual si\n' +
      '     lo bloqueado cumple el rango nuevo: acá es rojo porque el próximo `npm install` lo reescribe.'
  )
}

if (incumplidos.length > 0) {
  problemas.push(
    `${incumplidos.length} dependencia(s) que ⊥ cumplen lo que pide quien las usa:\n` +
      primeras(incumplidos) +
      '\n     `npm ci` rechaza un lockfile así, o instala un árbol que nadie probó. Suele quedar de un\n' +
      '     merge resuelto a mano: volver al lockfile de una rama sana y correr `npm install`. Un override\n' +
      '     nuevo en un repo con workspaces pide borrar el lockfile y generarlo de nuevo.'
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
  `  Al día con package.json, y ${rangos} rangos cumplidos` +
    (sinOpinar > 0
      ? ` (otros ${sinOpinar} ⊥ son un rango de versiones: solo se vio que estén).`
      : '.')
)
console.log(
  '  ⚠️ Esto verifica ORIGEN e INMUTABILIDAD, ⊥ que el código sea bueno. Un paquete puede'
)
console.log('     venir del registry oficial, con su hash intacto, y ser malicioso desde el día 1.')
