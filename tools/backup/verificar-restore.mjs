#!/usr/bin/env node
/**
 * Restaura el backup en una base EFÍMERA y le hace preguntas.
 *
 * ```bash
 * node tools/backup/verificar-restore.mjs .backups/2026-09-05T12-00-00
 * ```
 *
 * ## Por qué ⊥ alcanza con que el backup «se haya hecho»
 *
 * `pg_dump` sale 0 y produce un archivo de 2 KB sin una sola fila. **La única evidencia válida de
 * que un backup sirve es una base restaurada que contesta queries.** Todo lo demás —que el script
 * corrió, que el archivo pesa, que el `.sql` parsea— es evidencia de otra cosa.
 * 🔗 `guarnold-hub/base-proyectos/docs/principles/chequeos-que-mienten.md`.
 *
 * ## 🔴 Los tres hallazgos del primer ensayo
 *
 * Ninguno se deduce leyendo. Los tres aparecieron **corriéndolo**, en los primeros minutos:
 *
 * 1. **El archivo de roles ⊥ se puede restaurar.** Muere en
 *    `GRANT SET ON PARAMETER "log_min_messages"` — pide superusuario. ⊥ invalida el backup (los
 *    roles son de cluster y ya existen en cualquier Supabase), pero si el plan de recuperación
 *    decía *"restauro los roles"*, ese paso ⊥ corre.
 * 2. **⊥ se restaura como `postgres`.** El esquema `auth` muere en
 *    `must be able to SET ROLE "supabase_admin"`: sus objetos son de ese rol y `postgres` ⊥ es
 *    miembro. El usuario que todo el mundo escribe ⊥ puede restaurar el backup.
 * 3. **🔴 Los dumps se necesitan MUTUAMENTE.** El de `auth` trae un trigger sobre `auth.users` que
 *    llama a una función del esquema de la app; el de la app tiene decenas de referencias a
 *    `auth`. ∴ **ningún archivo restaura primero** y el orden obvio —el alfabético— ⊥ funciona.
 *    Se resuelve pasando dos veces por el esquema `auth`.
 *
 * Los tres juntos dicen lo mismo: **el juego de archivos que produce el flujo estándar ⊥ se
 * restaura solo.** Y todo eso pesa lo que tiene que pesar y sale con `exit 0`.
 *
 * ## Qué hace
 *
 * Crea una base nueva **en el Postgres de la Supabase local**, restaura ahí, pregunta y la borra.
 * ⊥ toca la base de desarrollo: una base aparte en el mismo servidor.
 *
 * ⚠️ Corre `psql` desde esta máquina contra el **puerto local** de la base (la `DB_URL` de
 * `status -o env`). Con `supa` ese puerto es un túnel al Docker del server, así que ⊥ hay
 * `docker exec`. Hace falta `psql`: los archivos del backup son SQL plano y se restauran con
 * varias sentencias, errores tolerados, algo que el paquete `pg` ⊥ hace. Si ⊥ hay `psql` en el
 * PATH, `stack-local.ejecutarPsql` lo corre DENTRO del contenedor de la base, por ssh al server
 * (con `supa` ya usado, o `STACK_SSH`/`SUPA_HOST`). Sin ninguna de las dos cosas, se detiene con
 * el motivo.
 *
 * ## ⚠️ Lo que este ensayo ⊥ prueba
 *
 * Que la app **arranque** contra la base restaurada. Prueba que los datos volvieron y que el
 * esquema los aguanta. Storage y Edge Functions ⊥ entran (⊥ están en el dump) 🔗 `backup-db.mjs`.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  entornoSupabase,
  conexionDesdeUrl,
  hayPsql,
  mensajeSinPsql,
  anfitrionDocker,
  projectIdDeConfig,
  ejecutarPsql,
} from '../scripts/stack-local.mjs'

const carpeta = process.argv[2]

if (!carpeta || !existsSync(carpeta)) {
  console.error(
    `\n✖ Falta la carpeta del backup.\n   node tools/backup/verificar-restore.mjs <carpeta>\n`
  )
  process.exit(1)
}

/**
 * Dirección de la base local (`DB_URL` de `status -o env`).
 * ⊥ se cae a la base remota a propósito: este script CREA Y BORRA bases.
 */
function dbUrlLocal() {
  if (!hayPsql() && !(anfitrionDocker() && projectIdDeConfig())) throw new Error(mensajeSinPsql())
  const url = entornoSupabase().DB_URL
  if (!url) throw new Error('`status -o env` ⊥ devolvió DB_URL.')
  return url
}

let dbUrl
try {
  dbUrl = dbUrlLocal()
} catch (error) {
  console.error(`\n✖ ${error.message}\n`)
  process.exit(1)
}

const BASE = `ensayo_restore_${Date.now()}`

/**
 * 🔴 `supabase_admin` y ⊥ `postgres` — hallazgo 2.
 *
 * ⚠️ La clave es la de la Supabase **local**, que es pública y siempre la misma. Este script ⊥
 * toca bases remotas a propósito (crea y borra bases) ∴ acá ⊥ hay secreto que proteger.
 *
 * Constante y ⊥ `process.env.X ?? 'postgres'`: nadie seteaba esa variable, y un fallback literal
 * a una clave es justo lo que `react-doctor/secret-in-fallback` marca como error (tumbaba el PR).
 */
const USUARIO = 'supabase_admin'
const CLAVE = 'postgres'

/** Corre `psql` (local, o dentro del contenedor del server) como `supabase_admin` en `base`. */
function correrPsql(base, args, input) {
  return ejecutarPsql(dbUrl, { usuario: USUARIO, clave: CLAVE, base, args, input })
}

/** Una query. Sin `ON_ERROR_STOP` una consulta rota devolvería vacío y se leería como un 0. */
function psql(base, sql) {
  const r = correrPsql(base, ['-tA', '-v', 'ON_ERROR_STOP=1', '-c', sql])
  if (r.status !== 0) throw new Error((r.stderr || r.stdout || 'psql fallo').trim())
  return r.stdout.trim()
}

/**
 * Restaura un archivo y **devuelve los `ERROR:` que psql escupio**.
 *
 * 🔴 Devolverlos es la mitad del valor de este script. Un restore que corre con errores tolerados
 * y ⊥ los muestra es un backup que se cree completo: `exit 0`, base con datos, y tres cosas que ⊥
 * entraron. Aca se juntan y se imprimen al final.
 */
function restaurar(base, archivo, tolerante) {
  const flags = tolerante ? [] : ['-v', 'ON_ERROR_STOP=1']
  const r = correrPsql(base, ['-q', ...flags], readFileSync(archivo, 'utf8'))
  const errores = (r.stderr ?? '')
    .split('\n')
    .filter((l) => l.startsWith('ERROR:'))
    .map((l) => l.replace(/^ERROR:\s*/, '').trim())
  if (r.status !== 0 && !tolerante) throw new Error(errores.join('\n') || r.stderr || 'psql fallo')
  return errores
}

/**
 * Crea los esquemas que el dump **da por existentes**.
 *
 * 🔴 Medido: el dump hace `CREATE EXTENSION ... WITH SCHEMA "graphql"` (y `extensions`, `vault`)
 * sin crear esos esquemas, y mete datos en `storage` y `supabase_functions` sin crear sus tablas.
 * En un proyecto Supabase nuevo todo eso YA esta —lo pone la plataforma— asi que el restore real
 * funciona. En cualquier otro lado, ⊥.
 *
 * La lista ⊥ esta escrita a mano: sale del propio dump (esquemas referenciados + esquemas destino
 * de un `CREATE EXTENSION`, menos los que el dump crea). Asi se entera sola de uno nuevo.
 */
function prepararEsquemas(base, archivos) {
  const texto = archivos.map((f) => readFileSync(resolve(carpeta, f), 'utf8')).join('\n')
  const citados = new Set([...texto.matchAll(/"([a-z_]+)"\."/g)].map((m) => m[1]))
  for (const m of texto.matchAll(/CREATE EXTENSION[^;]*WITH SCHEMA "([a-z_]+)"/g)) citados.add(m[1])
  for (const m of texto.matchAll(/CREATE SCHEMA (?:IF NOT EXISTS )?"([a-z_]+)"/g))
    citados.delete(m[1])
  citados.delete('pg_catalog')
  citados.delete('information_schema')
  citados.delete('public')

  const faltantes = [...citados].sort()
  if (faltantes.length > 0) {
    psql(base, faltantes.map((e) => `CREATE SCHEMA IF NOT EXISTS "${e}"`).join('; '))
  }

  // Lo mismo con las publicaciones: el dump hace `ALTER PUBLICATION "supabase_realtime" ADD
  // TABLE ...` sin crearla. La pone la plataforma, igual que los esquemas de arriba.
  const pubs = new Set([...texto.matchAll(/ALTER PUBLICATION "([a-z_]+)"/g)].map((m) => m[1]))
  for (const m of texto.matchAll(/CREATE PUBLICATION "([a-z_]+)"/g)) pubs.delete(m[1])
  for (const pub of pubs) psql(base, `CREATE PUBLICATION "${pub}"`)

  return [...faltantes, ...[...pubs].map((p) => `${p} (publicación)`)]
}
const disponibles = readdirSync(carpeta).filter((f) => f.endsWith('.sql'))

/**
 * El orden de restauración, y ⊥ es el alfabético.
 *
 * `auth-schema` aparece DOS veces (hallazgo 3): la primera pasada crea el esquema y las tablas —el
 * trigger que apunta a la app falla y se tolera—; la segunda, con la app ya puesta, lo crea. Sin
 * esa segunda pasada el restore «funciona» y la base queda **sin el trigger**: los usuarios nuevos
 * ⊥ quedarían bien dados de alta. Un backup que restaura de menos, en silencio.
 *
 * ⚠️ **Todos los pasos van tolerantes, y nada se traga en silencio**: cada `ERROR:` se junta y se
 * imprime al final. La razon es que el dump referencia objetos que pone la PLATAFORMA —
 * `storage.buckets`, `supabase_functions.hooks_id_seq`, la publicacion `supabase_realtime`— y
 * frenar ahi seria frenar por algo que en el destino real existe. Quien decide si el ensayo paso
 * son las **aserciones** contra la base restaurada, ⊥ el exit code de psql.
 */
const PASOS = [
  { parte: 'roles', nota: 'pide superusuario' },
  { parte: 'auth-schema', nota: '1a pasada: tablas', silencioso: true },
  { parte: '-schema', excluir: 'auth', nota: 'el esquema de la app' },
  { parte: 'auth-schema', nota: '2a pasada: el trigger' },
  { parte: 'data', nota: 'los datos' },
]

let fallo = null
let restaurados = 0
/** Lo que el restore no pudo meter. Se junta y se muestra: es el resultado, no un detalle. */
const noEntro = new Set()

try {
  psql('postgres', `CREATE DATABASE "${BASE}"`)
  console.log(
    `\n🧪 Ensayo de restore en \`${BASE}\` (${conexionDesdeUrl(dbUrl).host}:${conexionDesdeUrl(dbUrl).port}, como ${USUARIO})\n`
  )

  const asumidos = prepararEsquemas(BASE, disponibles)
  if (asumidos.length > 0) {
    console.log(`   El dump DA POR EXISTENTES ${asumidos.length} esquemas que no crea:`)
    console.log(`      ${asumidos.join(', ')}`)
    console.log(`      En un proyecto Supabase nuevo ya estan; en un Postgres pelado, no.`)
    console.log(`      Se crean vacios aca para que el ensayo pueda seguir.`)
    console.log('')
  }

  for (const paso of PASOS) {
    const archivo = disponibles.find(
      (f) => f.includes(paso.parte) && (!paso.excluir || !f.includes(paso.excluir))
    )
    // ⊥ es un skip silencioso: falta una pieza del backup y eso ! decirse.
    if (!archivo) throw new Error(`⊥ hay ningún archivo con \`${paso.parte}\` en ${carpeta}`)

    process.stdout.write(`   ${archivo.padEnd(20)} ${paso.nota.padEnd(24)} … `)
    const errores = restaurar(BASE, resolve(carpeta, archivo), true)
    /**
     * Que se REPORTA, y por que no todo.
     *
     * La 1a pasada por `auth` va en silencio: sus errores los arregla la 2a, que es la
     * autoritativa. Y de las demas se filtran dos formas que son ruido de repetir un dump
     * —"already exists" y "multiple primary keys"—, ambas de re-aplicar el mismo archivo.
     *
     * Sin este recorte el reporte trae 26 lineas de las cuales 24 son ruido, y un reporte con
     * ruido no se lee: es la misma forma en que se apago el barrido de docs que gritaba 41 veces.
     * Con el recorte quedan las 2 de verdad.
     */
    const RUIDO = /already exists|multiple primary keys/i
    if (!paso.silencioso) for (const e of errores) if (!RUIDO.test(e)) noEntro.add(e)
    console.log(errores.length === 0 ? 'ok' : `${errores.length} errores`)
    restaurados++
  }

  if (restaurados === 0) throw new Error('⊥ se restauró ningún archivo')

  console.log('')

  const problemas = []
  let comprobadas = 0
  const preguntar = (etiqueta, sql, esperado) => {
    comprobadas++
    const valor = psql(BASE, sql)
    const bien = esperado(valor)
    console.log(`   ${bien ? '✓' : '✖'} ${etiqueta}: ${valor}`)
    if (!bien) problemas.push(`${etiqueta} → ${valor}`)
  }

  // 🔴 La que motiva todo: un restore sin usuarios es una base sin nadie adentro, y es el
  // resultado por defecto si el esquema `auth` ⊥ entró en el backup.
  preguntar('usuarios en auth.users', 'select count(*) from auth.users', (v) => Number(v) > 0)
  preguntar('identidades', 'select count(*) from auth.identities', (v) => Number(v) > 0)

  // 🔴 El trigger de la 2ª pasada. Sin esta pregunta, un restore de una sola pasada daría VERDE y
  // la base quedaría sin él: es la aserción que convierte el hallazgo 3 en algo que ⊥ se olvida.
  preguntar(
    'triggers sobre auth.users',
    'select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid ' +
      'join pg_namespace n on n.oid = c.relnamespace ' +
      "where n.nspname = 'auth' and c.relname = 'users' and not t.tgisinternal",
    (v) => Number(v) > 0
  )

  // Las tablas de la app, sin nombrarlas a mano: una lista escrita a mano ⊥ se entera de la tabla
  // que alguien agregó el mes pasado.
  preguntar(
    'tablas de la app',
    'select count(*) from information_schema.tables where table_schema not in ' +
      "('pg_catalog','information_schema','auth','storage','extensions','graphql','graphql_public'," +
      "'realtime','vault','supabase_functions','net','cron','pgbouncer','_analytics','_realtime','pgsodium')",
    (v) => Number(v) > 0
  )

  // 🔴 Un restore que trae los datos y ⊥ las policies es una base ABIERTA con forma de base sana.
  preguntar('policies RLS', 'select count(*) from pg_policies', (v) => Number(v) > 0)
  preguntar(
    'tablas con filas',
    'select count(*) from pg_stat_user_tables where n_live_tup > 0',
    (v) => Number(v) > 0
  )

  if (comprobadas === 0) problemas.push('⊥ se hizo ninguna comprobación')

  if (problemas.length > 0) {
    fallo =
      `${problemas.length} de ${comprobadas} comprobaciones fallaron:\n` +
      problemas.map((p) => `     • ${p}`).join('\n')
  } else {
    console.log(`\n✓ Restore ensayado — ${comprobadas} comprobaciones sobre la base restaurada.`)
    if (noEntro.size > 0) {
      console.log('')
      console.log(`   ${noEntro.size} cosas que el dump referencia y no trae:`)
      for (const e of noEntro) console.log(`      - ${e}`)
      console.log('      Todas existen en un proyecto Supabase nuevo, o sea que el restore REAL')
      console.log('      las encuentra. Restaurar en otro lado las pierde, y no avisa.')
    }
    console.log(`   📅 Anotá la fecha del ensayo en el repo: uno de hace 6 meses vuelve a ser una`)
    console.log(`      suposición, y ⊥ hay nada que lo avise.\n`)
  }
} catch (error) {
  fallo = `el restore explotó:\n${(error.stderr || error.message || '').toString().slice(0, 1500)}`
} finally {
  // Se borra SIEMPRE, incluso si falló: una base de ensayo olvidada con datos reales adentro es
  // justo lo que este script ⊥ quiere dejar por ahí.
  try {
    psql('postgres', `DROP DATABASE IF EXISTS "${BASE}"`)
  } catch {
    console.error(`\n⚠️ ⊥ pude borrar \`${BASE}\`. Borrala a mano.`)
  }
}

if (fallo) {
  console.error(`\n✖ ${fallo}\n`)
  process.exit(1)
}
