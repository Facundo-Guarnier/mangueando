#!/usr/bin/env node
/**
 * verificar-deps.mjs — `npm audit` partido en runtime vs desarrollo.
 *
 * ## Por qué existe
 *
 * **15 alertas `high` que nadie mira son cero alertas.** `npm audit` cuenta en la misma bolsa dos
 * cosas que ⊥ tienen el mismo riesgo:
 *
 * - una vuln en una lib que parsea input del usuario y **viaja al navegador** → incidente;
 * - la misma vuln en un plugin de build (Vite, esbuild, Playwright) que corre en tu máquina y
 *   **⊥ viaja a ningún lado** → molestia.
 *
 * Un ReDoS en el segundo grupo ⊥ es un ReDoS explotable: ⊥ hay atacante del otro lado, el input
 * son tus propios archivos. Pero `npm audit` los suma juntos ∴ el número que imprime es tan alto
 * que **deja de leerse**, y ahí muere también la alerta que sí importaba.
 *
 * Medido en el repo piloto: **36 vulns totales, 20 de ellas `high`**. Partidas: **11 de runtime**
 * (8 `high`) y **25 de desarrollo**. El equipo miraba "20 high" y ⊥ hacía nada — con 8 habría
 * hecho algo. El ruido ⊥ es un problema estético: es el mecanismo por el que se ignora la señal.
 *
 * ∴ este script **falla SOLO por runtime**. Lo de desarrollo se informa y ⊥ frena el commit.
 *
 * ## 🔴 Este chequeo pide RED, y eso lo hace peligroso
 *
 * `npm audit` consulta el registry ∴ puede fallar por estar sin red, por proxy, por el registry
 * caído. Y acá está la trampa que ! evitar: **npm sale con exit 1 en los dos casos** — cuando
 * encontró vulns y cuando ⊥ pudo preguntar. Medido:
 *
 *   npm audit --json                        → exit 1, JSON con `metadata` (encontró 36)
 *   npm audit --json --registry=<caído>     → exit 1, JSON con `message` y SIN `metadata`
 *
 * ∴ **el exit code de npm ⊥ sirve para distinguirlos** y confiar en él es exactamente el bug de
 * `guarnold-hub/base-proyectos/docs/principles/chequeos-que-mienten.md`, sólo que al revés: en vez de dar verde sin mirar,
 * daría rojo sin mirar — y un rojo que aparece por estar en un tren se desactiva a la semana.
 *
 * La única señal honesta es **si volvió `metadata.vulnerabilities`**. Sin eso ⊥ se averiguó nada:
 * el script sale con un exit code propio (75) y lo dice con esas palabras. ⊥ verde, ⊥ el mismo
 * rojo que "hay vulns": son hechos distintos y ! reportarse distinto.
 *
 * ## Umbral
 *
 * `DEPS_UMBRAL` (default `high`). Ver la tabla de abajo para el porqué del default.
 *
 * Uso:
 *   node tools/scripts/verificar-deps.mjs
 *   DEPS_UMBRAL=moderate node tools/scripts/verificar-deps.mjs
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'

/**
 * Ordenadas de menor a mayor. El índice ES la comparación ∴ ⊥ hay que mantener un mapa aparte.
 */
const NIVELES = ['info', 'low', 'moderate', 'high', 'critical']

/**
 * `high` como default ⊥ es un número redondo elegido al azar: es dónde queda la línea para que el
 * rojo signifique algo.
 *
 * - `critical` sólo → deja pasar los `high`, que en runtime son la mayoría de lo que importa
 *   (8 de las 11 del piloto). Un gate que ⊥ se enciende nunca es decorado.
 * - `moderate` o menos → en el piloto suma transitivas de las que ⊥ hay fix, y un gate que ⊥ se
 *   puede apagar arreglando algo se apaga con `--no-verify`. Ese es el final de todos ellos.
 *
 * ∴ `high` es el nivel más bajo que todavía es **accionable**. Bajalo por proyecto cuando el árbol
 * esté limpio, ⊥ antes: el orden importa, porque un umbral que arranca ruidoso nunca se limpia.
 */
const UMBRAL = (process.env.DEPS_UMBRAL ?? 'high').toLowerCase()

if (!NIVELES.includes(UMBRAL)) {
  console.error(`\n✖ DEPS_UMBRAL="${UMBRAL}" ⊥ es un nivel válido.`)
  console.error(`  Elegí uno de: ${NIVELES.join(', ')}\n`)
  process.exit(1)
}

const MINIMO = NIVELES.indexOf(UMBRAL)

/**
 * Corre un `npm audit` y devuelve el reporte **sólo si de verdad hay reporte**.
 *
 * ⚠️ El `try` ⊥ está para "por si acaso": el caso normal de un registry inalcanzable ES un JSON
 * bien formado con `message` en vez de `metadata`, y el de un proxy que devuelve HTML ES un
 * `JSON.parse` que explota. Los dos ! terminar en `{ ok: false }`, ⊥ en un reporte vacío que el
 * resto del script cuente como "0 vulns".
 */
function auditar(args) {
  /**
   * ⚠️ Se invoca el `npm-cli.js` con el MISMO node que corre este script, ⊥ el comando `npm`.
   * Las dos alternativas obvias fallan, medido en Windows:
   *
   * - `shell: true` → Node concatena los argumentos sin escaparlos (DEP0190) ∴ un chequeo de
   *   supply chain abriría su propia inyección de comandos.
   * - `spawnSync('npm.cmd')` sin shell → **EINVAL**: desde la CVE-2024-27980 Node ⊥ ejecuta `.cmd`
   *   sin shell. Y el modo en que esto falla es el peligroso: el script muere ANTES de preguntarle
   *   nada al registry, ∴ sin el chequeo de `metadata` de más abajo esto habría sido un "✓ limpio"
   *   sin haber auditado un solo paquete. 🔗 chequeos-que-mienten.md, el caso entero.
   *
   * El `.js` es un archivo normal ∴ lo ejecuta `process.execPath` directo, sin shell y sin `.cmd`.
   */
  const cli = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')
  const usarCli = existsSync(cli)
  const bin = usarCli ? process.execPath : process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const argv = usarCli ? [cli, 'audit', '--json', ...args] : ['audit', '--json', ...args]

  const r = spawnSync(bin, argv, {
    encoding: 'utf8',
    shell: !usarCli && process.platform === 'win32', // último recurso: sin el .js ⊥ hay otra forma
    maxBuffer: 64 * 1024 * 1024, // el JSON completo del piloto son 44 KB, pero un monorepo escala
  })

  if (r.error)
    return { ok: false, red: false, porque: `⊥ se pudo ejecutar npm: ${r.error.message}` }

  let json
  try {
    json = JSON.parse(r.stdout)
  } catch {
    const pista = (r.stderr || r.stdout || '').trim().split('\n')[0] ?? '(sin salida)'
    return { ok: false, red: true, porque: `npm ⊥ devolvió JSON: ${pista}` }
  }

  /**
   * 🔴 Acá se decide todo. `metadata.vulnerabilities` es lo ÚNICO que prueba que el registry
   * contestó. El exit code ⊥ prueba nada: vale 1 tanto con 36 vulns como sin red.
   */
  if (!json?.metadata?.vulnerabilities) {
    /**
     * npm distingue sus propias fallas con `error.code` (ENOLOCK sin lockfile, EUSAGE, …). ⊥ son
     * problemas de red y decir "sin red" ahí manda a arreglar lo que ⊥ está roto: un diagnóstico
     * equivocado cuesta lo mismo que ninguno.
     */
    const err = json?.error
    if (err?.code) {
      return {
        ok: false,
        red: false,
        porque: `npm falló con ${err.code}: ${err.summary ?? ''}`.trim(),
        pista: err.detail,
      }
    }
    return {
      ok: false,
      red: true,
      porque: json?.message ?? 'la respuesta ⊥ trae `metadata.vulnerabilities`',
    }
  }

  return { ok: true, json }
}

const runtime = auditar(['--omit=dev'])
const total = auditar([])

// ── ⊥ pude averiguar ≠ ⊥ hay nada ────────────────────────────────────────────
if (!runtime.ok || !total.ok) {
  const fallo = runtime.ok ? total : runtime

  console.error('\n✖ ⊥ pude averiguar si hay vulnerabilidades.\n')
  console.error(`   ${fallo.porque}\n`)
  if (fallo.pista) console.error(`   ${fallo.pista.split('\n').join('\n   ')}\n`)

  /**
   * Dos finales distintos porque son dos problemas distintos, y decirle "sin red" a alguien que
   * ⊥ tiene lockfile lo manda a revisar el wifi. 🔗 chequeos-que-mienten.md regla 2: decir QUÉ
   * falta y EL COMANDO que lo destraba.
   */
  if (fallo.red) {
    console.error('   `npm audit` consulta el registry ∴ sin red ⊥ hay respuesta. Esto ⊥ es "está')
    console.error('   todo bien" ni "hay vulns": es que **el chequeo ⊥ pudo mirar**, y sale con un')
    console.error('   código propio (75) para que se distinga de un rojo de verdad.\n')
    console.error('   Probá:  npm audit --json | head\n')
    process.exit(75) // EX_TEMPFAIL: ⊥ 1, para que el CI pueda diferenciar "infra" de "hallazgo"
  }

  console.error(
    '   Esto ⊥ es la red: es el proyecto o el entorno. Un ✓ acá sería mentira ∴ rojo.\n'
  )
  process.exit(1)
}

/**
 * Cuenta por severidad los paquetes que aparecen en `presentes` y ⊥ en `ausentes`.
 * La resta total − runtime es la definición de "sólo desarrollo": ⊥ hay flag de npm que lo dé
 * directo ∴ se calcula, y por eso hacen falta las dos corridas.
 */
function partir(presentes, ausentes) {
  const salida = []
  for (const [nombre, v] of Object.entries(presentes)) {
    if (ausentes && nombre in ausentes) continue
    salida.push({ nombre, severidad: v.severity, arreglable: v.fixAvailable !== false })
  }
  return salida.sort((a, b) => NIVELES.indexOf(b.severidad) - NIVELES.indexOf(a.severidad))
}

const vulnsRuntime = runtime.json.vulnerabilities ?? {}
const vulnsTotal = total.json.vulnerabilities ?? {}

const enRuntime = partir(vulnsRuntime, null)
const soloDev = partir(vulnsTotal, vulnsRuntime)

/**
 * 🔗 `guarnold-hub/base-proyectos/docs/principles/chequeos-que-mienten.md` regla 1: contar lo VERIFICADO, ⊥ lo declarado.
 * Acá lo verificado son los paquetes que el audit realmente recorrió — el número que npm mismo
 * reporta, ⊥ el largo de la lista de vulns (que puede ser 0 legítimamente).
 */
const deps = total.json.metadata.dependencies ?? {}
const verificados = deps.total ?? 0

if (verificados === 0) {
  console.error('\n✖ `npm audit` revisó 0 dependencias.\n')
  console.error('   Un árbol vacío ⊥ es un árbol limpio: casi siempre es que falta `npm ci`, o que')
  console.error('   se corrió fuera de la raíz del proyecto. Un ✓ acá sería mentira.\n')
  process.exit(1)
}

const graves = enRuntime.filter((v) => NIVELES.indexOf(v.severidad) >= MINIMO)

// ── Desarrollo: se informa, ⊥ frena ──────────────────────────────────────────
if (soloDev.length > 0) {
  const porSev = {}
  for (const v of soloDev) porSev[v.severidad] = (porSev[v.severidad] ?? 0) + 1
  const resumen = NIVELES.filter((n) => porSev[n])
    .reverse()
    .map((n) => `${porSev[n]} ${n}`)
    .join(', ')

  console.log(`⚠️  ${soloDev.length} vulnerabilidad(es) SÓLO en devDependencies: ${resumen}`)
  console.log('    Ese código ⊥ viaja al navegador: corre en tu máquina y en el CI ∴ ⊥ frena nada.')
  console.log(`    ${soloDev.map((v) => v.nombre).join(', ')}`)
  console.log('    Verlas:  npm audit --include=dev\n')
}

// ── Runtime: esto sí frena ───────────────────────────────────────────────────
if (graves.length > 0) {
  console.error(`\n✖ ${graves.length} vulnerabilidad(es) de RUNTIME >= ${UMBRAL}:\n`)
  for (const v of graves) {
    const fix = v.arreglable ? 'hay fix' : '⊥ hay fix publicado'
    console.error(`   • ${v.nombre} — ${v.severidad} (${fix})`)
  }
  console.error(
    `\n   Estas SÍ viajan al navegador ∴ son las que se explotan con input de un tercero.\n` +
      `   Arreglar:  npm audit fix          (o \`npm audit fix --force\` si pide major)\n` +
      `   Detalle:   npm audit --omit=dev\n` +
      `   Si alguna ⊥ tiene fix, subí el umbral a mano y **anotá por qué**: un umbral movido\n` +
      `   sin explicación es un chequeo apagado con otro nombre.\n`
  )
  process.exit(1)
}

const menores = enRuntime.length - graves.length
console.log(
  `✓ Deps OK — ${verificados} dependencias auditadas (${deps.prod ?? '?'} prod / ${deps.dev ?? '?'} dev).`
)
console.log(
  `  Runtime: ${enRuntime.length} vulnerabilidad(es), ninguna >= ${UMBRAL}` +
    (menores > 0 ? ` (${menores} por debajo del umbral).` : '.')
)
console.log('  ⚠️ Esto mira el árbol instalado HOY. Una vuln se publica cuando se publica ∴ verde')
console.log('     hoy ⊥ es verde mañana: el valor está en correrlo seguido, ⊥ en el ✓ de esta vez.')
