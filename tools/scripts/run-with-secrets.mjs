#!/usr/bin/env node
/**
 * run-with-secrets.mjs — arranca un comando con los secretos inyectados.
 *
 * Cascada deliberada, de más seguro a menos:
 *
 *   1. Infisical   → si el CLI está instalado Y el repo tiene .infisical.json.
 *                    Los secretos ⊥ tocan el disco.
 *   2. .env local  → fallback. Funciona, pero los secretos viven en disco.
 *                    Avisa, para que ⊥ se vuelva el estado normal por inercia.
 *   3. Error       → ninguno de los dos. Falla RUIDOSO diciendo qué hacer.
 *
 * Por qué un script y ⊥ el launch.json directo: launch.json es declarativo,
 * ⊥ tiene condicionales. Poniendo "runtimeExecutable": "infisical" el arranque
 * FALLA en cualquier máquina sin el CLI — justo lo que esta cascada evita.
 *
 * Uso:
 *   node tools/scripts/run-with-secrets.mjs npm run dev
 *   node tools/scripts/run-with-secrets.mjs -- npm run dev
 *
 * Salidas: el exit code del comando hijo, o 1 si ⊥ hay forma de conseguir secretos.
 */

import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'

const RESET = '\x1b[0m'
const DIM = '\x1b[2m'
const RED = '\x1b[31m'
const GREEN = '\x1b[32m'
const YELLOW = '\x1b[33m'
const CYAN = '\x1b[36m'

const projectDir = process.cwd()

// `--` es opcional: sirve para que npm ⊥ se coma los flags del comando hijo.
const argv = process.argv.slice(2)
const args = argv[0] === '--' ? argv.slice(1) : argv

if (args.length === 0) {
  process.stderr.write(
    `${RED}run-with-secrets: falta el comando a ejecutar.${RESET}\n` +
      `  Ejemplo: node tools/scripts/run-with-secrets.mjs npm run dev\n`
  )
  process.exit(1)
}

/** ¿Está el ejecutable en PATH? */
function existeComando(cmd) {
  // `infisical --version` en vez de `where/which`: funciona igual en Windows y Unix,
  // y confirma que el binario ARRANCA, ⊥ solo que el archivo existe.
  const r = spawnSync(cmd, ['--version'], { shell: true, stdio: 'ignore' })
  return r.status === 0
}

const tieneConfigInfisical = existsSync(path.join(projectDir, '.infisical.json'))
const tieneCliInfisical = existeComando('infisical')
const tieneEnv = existsSync(path.join(projectDir, '.env'))

let comando
let etiqueta

if (tieneCliInfisical && tieneConfigInfisical) {
  comando = ['infisical', 'run', '--silent', '--', ...args]
  etiqueta = `${GREEN}[infisical]${RESET} secretos inyectados desde Infisical`
} else if (tieneEnv) {
  comando = args
  etiqueta =
    `${YELLOW}[.env]${RESET} usando el .env local ${DIM}(los secretos están en disco)${RESET}\n` +
    `${DIM}   ${
      !tieneCliInfisical
        ? 'El CLI de Infisical ⊥ está instalado: winget install infisical.infisical'
        : 'Este repo ⊥ tiene .infisical.json: corré "infisical init"'
    }${RESET}`
} else {
  // Ni Infisical ni .env: arrancar igual daría un fallo confuso más adelante
  // (undefined en una variable, un 401 de una API). Mejor cortar acá.
  process.stderr.write(
    `\n${RED}No hay forma de conseguir los secretos.${RESET}\n\n` +
      `  ${
        tieneCliInfisical ? '✓' : '✗'
      } CLI de Infisical    ${DIM}winget install infisical.infisical${RESET}\n` +
      `  ${tieneConfigInfisical ? '✓' : '✗'} .infisical.json     ${DIM}infisical init${RESET}\n` +
      `  ✗ .env               ${DIM}copiá .env.example y completalo${RESET}\n\n` +
      `Elegí uno de los dos caminos. ${CYAN}Infisical es el recomendado${RESET}: ` +
      `los secretos ⊥ quedan en disco.\n\n`
  )
  process.exit(1)
}

process.stderr.write(`${etiqueta}\n`)

const r = spawnSync(comando[0], comando.slice(1), {
  cwd: projectDir,
  shell: true,
  stdio: 'inherit',
})

// spawnSync devuelve status null si al proceso lo mató una señal.
process.exit(r.status ?? 1)
