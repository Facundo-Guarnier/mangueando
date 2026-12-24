#!/usr/bin/env node
/**
 * Backup de la base, en CUATRO archivos — y el cuarto es el motivo de que esto exista.
 *
 * ```bash
 * node tools/backup/backup-db.mjs                    # la Supabase LOCAL (supa en la PC, supabase en CI)
 * node tools/backup/backup-db.mjs --db-url "<url>"   # una remota (pide credenciales)
 * ```
 *
 * ## 🔴 Lo medido: el dump por defecto trae los DATOS de `auth` y ⊥ su ESQUEMA
 *
 * Medido en el piloto (2026-09-05), con la Supabase local:
 *
 * | Archivo | Qué trae |
 * |---|---|
 * | `schema.sql` (54 KB) | `CREATE SCHEMA` de **`guarnote` y nada más**. 15 tablas, todas de la app |
 * | `data.sql` (68 KB) | 7 tablas de `auth` **con datos**: `users`, `identities`, `sessions`… |
 * | `roles.sql` (370 B) | Solo `ALTER ROLE` — ajustes. **⊥ crea ningún rol** |
 *
 * ∴ el juego de 3 archivos que documenta el flujo estándar **⊥ es restaurable sobre un Postgres
 * pelado**: los datos referencian `auth.users` y ese esquema ⊥ está en ninguna parte del dump.
 * Solo restaura sobre algo que **ya sea una Supabase**.
 *
 * Y el modo de falla es el peor posible: el juego de archivos **se ve completo**. Pesa lo que
 * tiene que pesar, `pg_dump` salió 0, y el día del incidente aparece que el plan *"levanto un
 * Postgres y restauro"* ⊥ funciona.
 *
 * ⚠️ El esquema `auth` **sí se puede pedir** —`--schema auth` da 46 KB con `CREATE SCHEMA` y 23
 * tablas— pero hay que **pedirlo**. Este script lo pide. Es la mitad del valor de la pieza.
 *
 * ## 🔴 El archivo que sale de acá es material de credenciales
 *
 * `data.sql` lleva `auth.users.encrypted_password` (hashes bcrypt), `auth.sessions` y las claves
 * de refresh. Medido: el dump local trae 2 hashes, uno por usuario.
 *
 * ∴ ⊥ va al repo, ⊥ va a un chat, ⊥ va a un drive compartido sin cifrar. Este script **se niega a
 * escribir dentro del repo si el destino ⊥ está en `.gitignore`**, porque la forma en que ese
 * archivo termina publicado ⊥ es una decisión: es un `git add -A` distraído.
 *
 * ## Lo que este backup ⊥ cubre — y decirlo es la otra mitad de su valor
 *
 * - **Los archivos de Storage.** Los buckets ⊥ están en la base. Un restore deja la app con las
 *   filas que apuntan a imágenes que ⊥ existen.
 * - **Las Edge Functions.** Viven en el repo y se despliegan aparte.
 * - **Los secretos** (`supabase secrets`), la config de Auth (providers, plantillas de mail) y las
 *   claves de API del proyecto.
 * - **El daño ya cometido.** Si una migración borró datos el martes, el backup del miércoles trae
 *   el borrado adentro. El modo de falla real ⊥ es que se caiga el disco de Supabase: es una
 *   migración que corrompe y se descubre días después.
 */

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { volcarLocal } from '../scripts/stack-local.mjs'

const DESTINO = process.env.BACKUP_DIR ?? resolve(process.cwd(), '.backups')

const args = process.argv.slice(2)
const dbUrl = args.includes('--db-url') ? args[args.indexOf('--db-url') + 1] : null
const origen = dbUrl ? ['--db-url', dbUrl] : ['--local']

/**
 * Los 4 dumps. El orden es el de restauración, ⊥ alfabético: `auth-schema` ! ir antes que `data`
 * o los INSERT de `auth.users` ⊥ tienen dónde caer.
 */
const PIEZAS = [
  { archivo: '01-roles.sql', flags: ['--role-only'], minimo: 100 },
  { archivo: '02-auth-schema.sql', flags: ['--schema', 'auth'], minimo: 5_000 },
  { archivo: '03-schema.sql', flags: [], minimo: 5_000 },
  { archivo: '04-data.sql', flags: ['--data-only'], minimo: 500 },
]

function estaIgnorado(ruta) {
  try {
    execFileSync('git', ['check-ignore', '-q', ruta], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

if (!existsSync(DESTINO)) mkdirSync(DESTINO, { recursive: true })

if (!estaIgnorado(DESTINO)) {
  console.error(
    `\n✖ \`${DESTINO}\` ⊥ está en \`.gitignore\`.\n\n` +
      `   El dump lleva los hashes bcrypt de las contraseñas y las sesiones activas. Un \`git add\n` +
      `   -A\` distraído lo publica, y en un repo de cliente eso ⊥ se deshace con un commit.\n` +
      `   Agregá la carpeta al \`.gitignore\` antes de correr esto.\n`
  )
  process.exit(1)
}

const marca = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
const carpeta = resolve(DESTINO, marca)
mkdirSync(carpeta, { recursive: true })

console.log(`\n📦 Backup → ${carpeta}\n`)

for (const pieza of PIEZAS) {
  const salida = resolve(carpeta, pieza.archivo)
  process.stdout.write(`   ${pieza.archivo} … `)

  if (dbUrl) {
    // Remota: el CLI real (`supa` rechaza lo que va a la nube) y escribe el archivo el mismo.
    execFileSync('supabase', ['db', 'dump', ...origen, ...pieza.flags, '-f', salida], {
      stdio: ['ignore', 'ignore', 'pipe'],
    })
  } else {
    // Local: por stack-local (`supa` en la PC, `supabase` en CI). Sale por stdout y lo escribimos
    // aca: con `supa`, `-f` dejaria el archivo en el server.
    try {
      writeFileSync(salida, volcarLocal(pieza.flags))
    } catch (error) {
      console.error(
        `\n\n✖ ${pieza.archivo}: el dump local fallo. ¿Esta levantada la base? (\`supa start\`)`
      )
      console.error(
        String(error.stderr ?? error.message)
          .trim()
          .slice(0, 1500)
      )
      process.exit(1)
    }
  }

  const bytes = statSync(salida).size

  /**
   * 🔴 «El script de backup corrió sin error» es el chequeo que miente. `pg_dump` sale 0 y produce
   * un archivo de 2 KB sin una sola fila — sintaxis SQL válida, cero contenido. El tamaño mínimo ⊥
   * prueba que el backup sirva (para eso está `verificar-restore.mjs`), pero **sí** caza el archivo
   * vacío, que es el modo de falla que ⊥ avisa.
   */
  if (bytes < pieza.minimo) {
    console.error(
      `\n\n✖ ${pieza.archivo} salió con ${bytes} bytes (mínimo esperado: ${pieza.minimo}).\n` +
        `   \`supabase db dump\` salió 0 igual. Un dump vacío es SQL válido.\n`
    )
    process.exit(1)
  }

  console.log(`${(bytes / 1024).toFixed(1)} KB`)
}

const hashes = (readFileSync(resolve(carpeta, '04-data.sql'), 'utf8').match(/\$2[aby]\$/g) ?? [])
  .length

console.log(
  `\n✓ 4 archivos escritos.\n\n` +
    `   🔴 Contienen ${hashes} hashes de contraseña y las sesiones activas. Cifralos o borralos;\n` +
    `      ⊥ los subas a ningún lado sin cifrar.\n` +
    `   ⚠️  Un backup ⊥ ensayado es una suposición. Ahora:\n` +
    `      node tools/backup/verificar-restore.mjs ${carpeta}\n`
)
