#!/usr/bin/env node
/**
 * Carga supabase/seed/test-seed.sql en la Supabase local.
 *
 * Existe como script y ⊥ como una linea en package.json por dos motivos:
 *   1. La URL se obtiene de `status -o env`, ⊥ del nombre del contenedor. Ese nombre depende
 *      de `project_id` en config.toml — hardcodearlo hace que renombrarlo rompa todo en silencio.
 *   2. Funciona igual en Windows y en el CI (Linux), sin depender de `<` ni de comillas del shell.
 *
 * Se conecta por el puerto local con la `DB_URL` (con `supa` ese puerto es un tunel al Docker del
 * server): usa `psql` si esta en el PATH y, si ⊥, el paquete `pg` cuando el repo lo tiene. ⊥ usa
 * `docker exec`: con el Docker en el server no hay contenedor local. Ver `stack-local.mjs`.
 */

import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { entornoSupabase, ejecutarArchivoSql } from './stack-local.mjs'

const RAIZ = process.cwd()
const SEED = path.join(RAIZ, 'supabase', 'seed', 'test-seed.sql')

if (!existsSync(SEED)) {
  console.error(`No existe el seed: ${SEED}`)
  process.exit(1)
}

let dbUrl
try {
  dbUrl = entornoSupabase().DB_URL
} catch (error) {
  console.error(error.message)
  process.exit(1)
}
if (!dbUrl) {
  console.error('`status -o env` ⊥ devolvio DB_URL.')
  process.exit(1)
}

try {
  await ejecutarArchivoSql(dbUrl, readFileSync(SEED, 'utf8'))
} catch (error) {
  console.error(`\n${error.message}`)
  console.error('El seed fallo. Si la DB quedo a medias, corré: npm run db:reset')
  process.exit(1)
}

console.log('Seed aplicado.')
