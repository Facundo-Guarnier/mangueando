/**
 * Pre-commit quality gate
 *
 * Order is intentional:
 *  0. gitleaks     → secrets scan on staged content. FIRST: a leaked credential is the only
 *                    failure here that is irreversible once pushed, and rejecting it in 1s beats
 *                    spending 30s on tsc + tests to reject the same commit anyway.
 *  1. lint-staged  → Prettier + ESLint --fix on staged files (may modify files)
 *  2. deriva       → ¿este commit deja la plantilla del hub atrás? Barato (lee archivos) ∴ va
 *                    antes de tsc/vitest. Y va DESPUÉS de lint-staged a propósito: Prettier puede
 *                    reformatear un archivo compartido, y comparar el contenido de antes daría
 *                    verde mientras lo que entra al commit ya difiere de la plantilla.
 *  3. tsc --noEmit → type-check full project AFTER lint-staged auto-fixes
 *  4. vitest       → unit + integration tests AFTER types pass
 *
 * If step N modifies something that breaks step N+1, the commit is blocked.
 */

import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'

const isWindows = process.platform === 'win32'

/**
 * Run a shell command synchronously.
 * @param {string} cmd - Command string.
 * @param {string} label - Label shown in error output.
 * @param {{ mostrar?: boolean }} [opts] - `mostrar`: print the output on success too (for a step that warns without failing).
 * @returns {boolean} true if exit code === 0
 */
function run(cmd, label, { mostrar = false } = {}) {
  process.stdout.write(`\x1b[36m[${label}]\x1b[0m Ejecutando...\r`)

  // On Windows, force UTF-8 code page (65001) for the command execution
  const finalCmd = isWindows ? `chcp 65001 > nul && ${cmd}` : cmd

  const result = spawnSync(finalCmd, [], {
    cwd: process.cwd(),
    shell: true,
    stdio: 'pipe',
    // We use buffer to avoid early UTF-8 decoding issues if the shell output is mixed
    encoding: 'buffer',
    env: {
      ...process.env,
      FORCE_COLOR: '1',
      // Force cmd.exe as script shell to avoid PowerShell profile issues on Windows
      NPM_CONFIG_SCRIPT_SHELL: isWindows ? 'cmd.exe' : process.env.SHELL,
    },
  })

  const decode = (buf) => {
    if (!buf || buf.length === 0) return ''
    try {
      return buf.toString('utf8')
    } catch {
      return buf.toString('latin1')
    }
  }

  if (result.status !== 0) {
    process.stdout.write(' '.repeat(30) + '\r') // Clear "Ejecutando..."
    const stdout = decode(result.stdout)
    const stderr = decode(result.stderr)

    process.stderr.write('\n\x1b[31m\x1b[1mPre-Commit Error: Arreglar manualmente\x1b[0m\n')
    process.stderr.write(`\x1b[33m[${label}]\x1b[0m\n`)

    if (stdout) process.stderr.write(stdout)
    if (stderr) process.stderr.write(stderr)

    return false
  }

  process.stdout.write(`\x1b[32m[${label}]\x1b[0m ✓ Completado      \n`)
  if (mostrar) process.stdout.write(decode(result.stdout))
  return true
}

/**
 * Una etapa cuyo verificador ⊥ está instalado se SALTEA — pero a los gritos, en cada commit.
 *
 * 🔴 Antes eran llamadas fijas, y este archivo era el del piloto sin generalizar: el segundo repo
 * que lo instaló (2026-09-23) quedó con un gate que reventaba en el PRIMER commit, por
 * `scripts/deriva-hub.mjs` —que la plantilla ⊥ reparte: solo tiene sentido en el piloto— y por
 * `tools/headers/`, una pieza de nivel 9 que ese repo ⊥ tenía a propósito (⊥ sitio publicado).
 *
 * ⊥ es un skip silencioso (🔗 `guarnold-hub/base-proyectos/docs/principles/chequeos-que-mienten.md` §2-3): se imprime qué ⊥
 * corrió y por qué, cada vez. Si un repo que SÍ tenía la pieza la pierde, la línea lo dice.
 */
function etapaSiEsta(script, label, porQue, opts) {
  if (!existsSync(script)) {
    console.log(`\x1b[90m[${label}] ⊘ ${script} ⊥ instalado — ${porQue}\x1b[0m`)
    return true
  }
  return run(`node ${script}`, label, opts)
}


// ─── Step 0: gitleaks (secrets in staged content) ────────────────────────────
// Subcommand is `git --staged`, NOT `protect`: `protect` was removed in gitleaks v8.
// A hook using it fails with "unknown command" and blocks every commit.
const gitleaksInstalled =
  spawnSync('gitleaks version', [], { shell: true, stdio: 'ignore' }).status === 0

if (!gitleaksInstalled) {
  // Missing tool ≠ clean repo. Say so loudly instead of passing silently.
  process.stderr.write(
    '\n\x1b[31m\x1b[1mPre-Commit Error: gitleaks no está instalado\x1b[0m\n' +
      'No se puede verificar que no haya secretos en el commit.\n' +
      'Instalalo con: \x1b[36mwinget install gitleaks\x1b[0m\n' +
      'Si no podés instalarlo, avisale al owner: el hook no se saltea.\n'
  )
  process.exit(1)
}

const secretsOk = run('gitleaks git --staged --redact --no-banner', 'gitleaks')
if (!secretsOk) process.exit(1)

// ─── Step 1: lint-staged (Prettier → ESLint --fix on staged files) ───────────
const npx = isWindows ? 'npx.cmd' : 'npx'
const lintOk = run(`${npx} lint-staged --quiet`, 'lint-staged')
if (!lintOk) process.exit(1)

// ─── Step 2: deriva plantilla↔piloto (hub) ───────────────────────────────────
// El proyecto piloto es el de `guarnold-hub`: lo que se arregla acá va a `base-proyectos/`. El
// 2026-08-29 se arregló el tour acá, se escribió la guía en el hub, y el código de la plantilla
// quedó con el bug → la plantilla repartía la guía Y el bug. Detalle en `scripts/deriva-hub.mjs`.
const derivaOk = etapaSiEsta('scripts/deriva-hub.mjs', 'deriva', 'solo existe en el repo piloto del hub')
if (!derivaOk) process.exit(1)

// ─── Step 2b: SEO/OG, SOLO si el commit toca el index.html ───────────────────
/**
 * Condicionado a propósito, y ⊥ por ser opcional: en un repo que ya existía, el `index.html` puede traer
 * problemas viejos (el piloto tenía 7). Incondicional bloquearía TODOS los commits por un bug
 * preexistente ∴ se saltearía con `--no-verify`, y un gate que se saltea ⊥ es un gate. Así avisa en
 * el momento útil: cuando alguien toca ese archivo.
 *
 * `mostrar`: con `noindex` el chequeo pasa y AVISA que el sitio ⊥ sale en los buscadores. Un aviso que
 * el hook se traga ⊥ avisa.
 */
const tocaIndex = spawnSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACM'], {
  encoding: 'utf8',
})
  .stdout?.split('\n')
  .some((l) => l.trim() === 'index.html')

if (tocaIndex) {
  const seoOk = etapaSiEsta('tools/seo/verificar-seo.mjs', 'seo', 'nivel 9: sin sitio publicado', { mostrar: true })
  if (!seoOk) process.exit(1)
}

// ─── Step 2c: cabeceras de seguridad ─────────────────────────────────────────
/**
 * INCONDICIONAL, al reves que el paso de SEO — y la diferencia ⊥ es de gusto: acá ⊥ hay deuda
 * preexistente que bloquearia todos los commits. `public/_headers` esta completo y en verde desde
 * el dia que se instalo ∴ si se pone rojo es porque alguien acaba de romperlo.
 *
 * Y condicionarlo a que el commit toque `public/_headers` seria justo ⊥ mirar cuando importa: la
 * forma de perder el archivo es **borrarlo o renombrarlo**, ⊥ editarlo. Corre en 40 ms.
 */
const headersOk = etapaSiEsta('tools/headers/verificar-headers.mjs', 'headers', 'nivel 9: sin sitio publicado')
if (!headersOk) process.exit(1)

// ─── Step 2d: lockfile (supply chain, SIN red) ───────────────────────────────
/**
 * Solo si el commit toca el `package-lock.json`: es el unico momento en que puede aparecer un
 * `resolved` apuntando a otro registry o un `integrity` faltante. Correrlo en cada commit seria
 * 1369 paquetes revisados para nada.
 *
 * 🔴 Y `verificar:deps` (el `npm audit` partido) **⊥ va aca**: pide RED. Un gate que falla cuando
 * estas sin conexion se saltea con `--no-verify`, y un gate que se saltea ⊥ es un gate. Ese va en
 * CI, donde la red es un dado. Sale con codigo 75 cuando ⊥ pudo preguntar, justamente para que se
 * distinga de un rojo de verdad.
 */
const tocaLock = spawnSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACM'], {
  encoding: 'utf8',
})
  .stdout?.split('\n')
  .some((l) => l.trim() === 'package-lock.json')

if (tocaLock) {
  const lockOk = etapaSiEsta('tools/scripts/verificar-lockfile.mjs', 'lockfile', 'nivel 5: ⊥ instalado')
  if (!lockOk) process.exit(1)
}

// ─── Step 2e: changelog de usuarios ──────────────────────────────────────────
/**
 * Condicionado a que el commit toque el changelog, y aca la condicion ⊥ es por deuda: es porque
 * ese archivo se escribe A MANO y ⊥ cambia solo. Correrlo en cada commit revisaria el mismo texto
 * ya aprobado, y un chequeo que corre sin poder encontrar nada nuevo es ruido que enseña a
 * ignorar la salida.
 *
 * Lo que caza: que una entrada cuente POR QUE algo estaba mal. Publicar 'arreglamos una RLS que
 * permitia ver tareas ajenas' es un boletin de vulnerabilidades con fecha.
 */
const tocaChangelog = spawnSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACM'], {
  encoding: 'utf8',
})
  .stdout?.split(String.fromCharCode(10))
  .some((l) => l.trim() === 'CHANGELOG-USUARIOS.md')

if (tocaChangelog) {
  const clOk = etapaSiEsta('tools/flags/verificar-changelog.mjs', 'changelog', 'nivel 9: sin feature flags')
  if (!clOk) process.exit(1)
}

// ─── Step 2f: copias del registro de UI ──────────────────────────────────────
/**
 * INCONDICIONAL: la copia que cambió sin declararse es justo la que nadie nombra en el commit. Va después de
 * lint-staged, porque el hash se toma sobre el archivo ya formateado. Node puro, sin red.
 * 🔗 `guarnold-hub/base-proyectos/docs/guides/registro-de-ui.md`.
 */
const registroOk = etapaSiEsta('tools/scripts/verificar-registro.mjs', 'registro-ui', 'sin componentes del registro')
if (!registroOk) process.exit(1)

// ─── Step 3: tsc --noEmit (full type-check, sees lint-staged fixes) ───────────
// `npm run typecheck` y ⊥ los `tsc --project …` escritos acá: los nombres de los tsconfig cambian
// por repo (uno solo, app+test, app+test+node) y eso obligaba a editar este archivo al instalarlo
// — en el segundo repo que lo recibió, con un solo `tsconfig.json`, este paso fallaba por un
// archivo que ⊥ existe. El script `typecheck` ya es obligatorio en el `package.json` de la
// plantilla ∴ cada repo declara ahí qué compilar, y esto ⊥ se toca.
const npm = isWindows ? 'npm.cmd' : 'npm'
const tscOk = run(`${npm} run -s typecheck`, 'tsc')
if (!tscOk) process.exit(1)

// ─── Step 4: vitest unit + integration (after types pass) ────────────────────
// Sin rutas a mano: las decide `vitest.config.ts` (excluye e2e y rls, que piden browser/DB).
const testsOk = run(`${npx} vitest run`, 'vitest')
if (!testsOk) process.exit(1)

process.stdout.write('\x1b[32m\x1b[1mPre-Commit: ✓ All checks passed.\x1b[0m\n')
process.exit(0)
