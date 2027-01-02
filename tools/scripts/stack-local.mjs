/**
 * Decide como se habla con la Supabase local, en la PC con Docker en el server y en CI.
 *
 * El CLI se elige asi, en este orden:
 *   1. En CI (`process.env.CI`): `supabase`. El Docker es el del runner y todo es local.
 *   2. Fuera de CI solo vale `supa` (corre el CLI en el server y abre tuneles a 127.0.0.1).
 *   3. Fuera de CI y sin `supa` en el PATH (o con `SUPABASE_CLI=supabase`): error. Sin acceso al
 *      server no hay base local: nunca se cae a `supabase` ni a `docker` locales.
 *
 * Con `supa` los puertos locales son tuneles, asi que alcanza con conectarse a 127.0.0.1 con la
 * `DB_URL` que da `status -o env`. Si ademas no hay `psql` en la PC, `psql` corre DENTRO del
 * contenedor de la base en el server, por `ssh <anfitrion> docker exec` (`ejecutarPsql`). El
 * anfitrion sale de `STACK_SSH` o `SUPA_HOST`, o del alias que `supa` ya eligio (su archivo
 * `supa-host.txt` en la carpeta temporal): nada de aca lo nombra.
 *
 * Este modulo no nombra hosts, alias ni proyectos: eso vive en la herramienta `supa`.
 */

import { execFileSync, spawnSync } from 'node:child_process'
import { closeSync, fstatSync, openSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ES_WINDOWS = process.platform === 'win32'

/** ¿Existe el comando en el PATH? */
export function hayComando(nombre) {
  const r = spawnSync(ES_WINDOWS ? 'where' : 'which', [nombre], { stdio: 'ignore' })
  return r.status === 0
}

export const MENSAJE_SIN_SERVER =
  'sin acceso al server no hay base local: fuera de CI solo se usa `supa` (el Docker es el del server). No se cae a `supabase` ni a `docker` locales.'

/**
 * Funcion pura: que CLI usar dado el entorno y si `supa` existe. Fuera de CI, sin `supa` (o con
 * `SUPABASE_CLI=supabase`) lanza un error en vez de caer al CLI local.
 * @param {{ env?: Record<string, string | undefined>, tieneSupa?: boolean }} [opciones]
 * @returns {'supabase' | 'supa'}
 */
export function elegirCli({ env = process.env, tieneSupa = false } = {}) {
  if (env.CI) return 'supabase'
  if (env.SUPABASE_CLI?.trim() === 'supabase' || !tieneSupa) throw new Error(MENSAJE_SIN_SERVER)
  return 'supa'
}

/** El CLI elegido para esta maquina. */
export function cliActual() {
  return elegirCli({ env: process.env, tieneSupa: !process.env.CI && hayComando('supa') })
}

/** Ejecuta el CLI elegido y devuelve su salida. `supa` es un .cmd en Windows: pide shell. */
export function ejecutarCli(args, opciones = {}) {
  const cli = cliActual()
  return execFileSync(cli, args, {
    encoding: 'utf8',
    shell: ES_WINDOWS && cli === 'supa',
    ...opciones,
  })
}

/** Convierte la salida de `status -o env` en un objeto clave → valor. */
export function parsearEnv(texto) {
  const salida = {}
  for (const linea of texto.split(/\r?\n/)) {
    const m = linea.match(/^([A-Z0-9_]+)="?([^"]*)"?\s*$/)
    if (m) salida[m[1]] = m[2]
  }
  return salida
}

/**
 * Entorno de la base local (`status -o env`). Si no esta levantada tira un error en prosa.
 * @returns {Record<string, string>}
 */
export function entornoSupabase() {
  let salida
  try {
    salida = ejecutarCli(['status', '-o', 'env'], { stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    throw new Error(mensajeBaseCaida())
  }
  return parsearEnv(salida)
}

/** Mensaje de "la base local no responde", igual para todos los scripts. */
export function mensajeBaseCaida() {
  return 'la base local no responde. Levantala con `supa start` (con Docker en el server) o, en CI, con el CLI de Supabase del runner.'
}

/**
 * Parte una `DB_URL` en lo que necesita `psql`. Permite cambiar usuario, clave y base.
 * @returns {{ host: string, port: string, usuario: string, clave: string, base: string }}
 */
export function conexionDesdeUrl(dbUrl, cambios = {}) {
  const u = new URL(dbUrl)
  return {
    host: u.hostname,
    port: u.port || '5432',
    usuario: cambios.usuario ?? decodeURIComponent(u.username),
    clave: cambios.clave ?? decodeURIComponent(u.password),
    base: cambios.base ?? (u.pathname.replace(/^\//, '') || 'postgres'),
  }
}

/** Argumentos y entorno para invocar `psql` contra una conexion (sin poner la clave en argv). */
export function argumentosPsql(conexion, extra = []) {
  return {
    args: [
      '-h',
      conexion.host,
      '-p',
      conexion.port,
      '-U',
      conexion.usuario,
      '-d',
      conexion.base,
      ...extra,
    ],
    env: { ...process.env, PGPASSWORD: conexion.clave },
  }
}

export function hayPsql() {
  return hayComando('psql')
}

export function mensajeSinPsql() {
  return 'hace falta `psql`: ni esta en el PATH ni hay con que entrar al contenedor del server (necesita `supa` ya usado, o STACK_SSH/SUPA_HOST, y un supabase/config.toml con project_id). Instala el cliente de PostgreSQL (solo psql) o, en CI, usa la imagen del runner que ya lo trae.'
}

/** Un nombre de alias ssh razonable (sin espacios ni opciones que se cuelen al comando). */
const ALIAS_VALIDO = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
const HORAS_CACHE_SUPA = 4

/**
 * Anfitrion SSH del server Docker, o `null` si no hay (Docker local o CI). Orden: `STACK_SSH`,
 * `SUPA_HOST`, y el alias que `supa` dejo en `supa-host.txt` (vale 4 h, igual que para `supa`).
 * Parametros inyectables para probarla sin tocar el disco.
 * @param {{ env?: Record<string, string | undefined>, leerCache?: () => string | null }} [opciones]
 * @returns {string | null}
 */
export function anfitrionDocker({ env = process.env, leerCache = leerCacheSupa } = {}) {
  const candidato = (env.STACK_SSH || env.SUPA_HOST || leerCache() || '').trim()
  return ALIAS_VALIDO.test(candidato) ? candidato : null
}

/** Alias que `supa` guardo (si el archivo existe y tiene menos de 4 h), o `null`. */
export function leerCacheSupa(archivo = join(tmpdir(), 'supa-host.txt')) {
  // La fecha y el contenido salen del mismo archivo abierto: por ruta, podría cambiar en el medio.
  let fd
  try {
    fd = openSync(archivo, 'r', 0o600)
    const horas = (Date.now() - fstatSync(fd).mtimeMs) / 3_600_000
    if (horas < 0 || horas >= HORAS_CACHE_SUPA) return null
    return readFileSync(fd, 'utf8').trim()
  } catch {
    return null
  } finally {
    if (fd !== undefined) closeSync(fd)
  }
}

const comillas = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`

/**
 * `[comando, args]` para correr `docker <args>`: por ssh al anfitrion; `docker` local solo en CI
 * (el del runner). Fuera de CI y sin anfitrion lanza un error.
 * @returns {[string, string[]]}
 */
export function comandoDocker(args, anfitrion = anfitrionDocker(), env = process.env) {
  if (!anfitrion) {
    if (env.CI) return ['docker', args]
    throw new Error(MENSAJE_SIN_SERVER)
  }
  return [
    'ssh',
    [
      '-o',
      'BatchMode=yes',
      '-o',
      'ConnectTimeout=10',
      anfitrion,
      ['docker', ...args].map(comillas).join(' '),
    ],
  ]
}

/** `project_id` del `supabase/config.toml` de `raiz`, o `null`. */
export function projectIdDeConfig(raiz = process.cwd()) {
  try {
    const toml = readFileSync(join(raiz, 'supabase', 'config.toml'), 'utf8')
    return toml.match(/^project_id\s*=\s*"([^"]+)"/m)?.[1] ?? null
  } catch {
    return null
  }
}

/** Nombre del contenedor de la base que levanta el CLI para un `project_id`. */
export function contenedorDb(projectId) {
  return `supabase_db_${projectId}`
}

/**
 * Corre `psql` y devuelve `{ status, stdout, stderr }`. Con `psql` en la PC va por el puerto
 * (el tunel de `supa`); sin el, DENTRO del contenedor de la base en el server, por ssh.
 * Dentro del contenedor se entra por el socket: la clave no hace falta.
 * @param {string} dbUrl la `DB_URL` de `status -o env`
 * @param {{ usuario?: string, clave?: string, base?: string, args?: string[], input?: string | Buffer }} [opciones]
 */
export function ejecutarPsql(dbUrl, { usuario, clave, base, args = [], input } = {}) {
  const cambios = { usuario, clave, base }
  for (const k of Object.keys(cambios)) if (cambios[k] === undefined) delete cambios[k]
  const conexion = conexionDesdeUrl(dbUrl, cambios)
  const opciones = { encoding: 'utf8', input, maxBuffer: 256 * 1024 * 1024 }
  if (hayPsql()) {
    const p = argumentosPsql(conexion, args)
    return spawnSync('psql', p.args, { ...opciones, env: p.env })
  }
  const anfitrion = anfitrionDocker()
  const projectId = projectIdDeConfig()
  if (!anfitrion || !projectId) throw new Error(mensajeSinPsql())
  const [cmd, cmdArgs] = comandoDocker(
    [
      'exec',
      '-i',
      contenedorDb(projectId),
      'psql',
      '-U',
      conexion.usuario,
      '-d',
      conexion.base,
      ...args,
    ],
    anfitrion
  )
  return spawnSync(cmd, cmdArgs, opciones)
}

/**
 * Volcado de la base local (`db dump --local <flags>`) como texto, por el CLI elegido. El CLI
 * escribe a stdout: con `supa` un `-f` quedaria en el server y no volveria a la PC.
 * `SUPA_TTY=0`: sin terminal, para que el SQL no se mezcle con salida de pty.
 * @param {string[]} [flags]
 * @returns {string}
 */
export function volcarLocal(flags = []) {
  return ejecutarCli(['db', 'dump', '--local', ...flags], {
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 1024 * 1024 * 1024,
    env: { ...process.env, SUPA_TTY: '0' },
  })
}

/**
 * Corre un archivo SQL: `psql` local si esta; si no, `psql` dentro del contenedor del server
 * (con `supa`); si no, el paquete `pg` cuando el repo lo tiene. Sin ninguno, error en prosa.
 */
export async function ejecutarArchivoSql(dbUrl, sql) {
  if (hayPsql()) {
    const { args, env } = argumentosPsql(conexionDesdeUrl(dbUrl), [
      '-v',
      'ON_ERROR_STOP=1',
      '-f',
      '-',
    ])
    const r = spawnSync('psql', args, { env, input: sql, stdio: ['pipe', 'inherit', 'inherit'] })
    if (r.status !== 0) throw new Error('psql fallo')
    return
  }
  // Sin psql en la PC: dentro del contenedor del server, si hay con que llegar.
  if (anfitrionDocker() && projectIdDeConfig()) {
    const r = ejecutarPsql(dbUrl, {
      usuario: 'postgres',
      args: ['-q', '-v', 'ON_ERROR_STOP=1', '-f', '-'],
      input: sql,
    })
    if (r.stdout) process.stdout.write(r.stdout)
    if (r.stderr) process.stderr.write(r.stderr)
    if (r.status !== 0) throw new Error('psql (en el contenedor) fallo')
    return
  }
  let pg
  try {
    // Especificador en variable: `pg` es opcional y el analisis de Vite ⊥ debe exigirlo.
    const paquete = 'pg'
    pg = (await import(/* @vite-ignore */ paquete)).default
  } catch {
    throw new Error(mensajeSinPsql())
  }
  const cliente = new pg.Client({ connectionString: dbUrl })
  await cliente.connect()
  try {
    await cliente.query(sql)
  } finally {
    await cliente.end()
  }
}

// Uso directo: `node tools/scripts/stack-local.mjs db reset --no-seed` corre el CLI elegido.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    ejecutarCli(process.argv.slice(2), { stdio: 'inherit' })
  } catch (error) {
    process.exit(typeof error.status === 'number' ? error.status : 1)
  }
}
