'use strict'

/**
 * Lectura del payload que Claude Code le pasa a un hook.
 *
 * ## Los dos errores que este modulo existe para no repetir
 *
 * Los dos hooks del repo hacian:
 *
 *   JSON.parse(process.env.CLAUDE_TOOL_INPUT || '{}')
 *
 * y **⊥ se ejecutaron nunca**, por dos motivos encadenados:
 *
 * 1. **El payload llega por STDIN, ⊥ por una variable de entorno.** Nada en el repo setea
 *    `CLAUDE_TOOL_INPUT`. El `|| '{}'` hacia que el parse tuviera exito con objeto vacio ∴
 *    el hook salia 0 sin imprimir nada, SIEMPRE.
 * 2. **La ruta ⊥ esta en la raiz del payload**, esta adentro de `tool_input`. Aun leyendo
 *    stdin, `entrada.file_path` habria seguido dando `undefined`.
 *
 * El modo de falla es el peor que hay: hook configurado, archivo presente, exit code 0.
 * Se lee como verde. Por eso el fallback silencioso de arriba ⊥ se replica aca: si ⊥ hay
 * payload, se devuelve `null` y el llamador decide — pero ⊥ se inventa un objeto vacio que
 * parezca un payload valido.
 *
 * 🔗 `docs/auditoria-seguridad-2026-09.md` §D4.
 */

const fs = require('fs')

/**
 * Lee el JSON del hook desde stdin. Devuelve `null` si ⊥ hay nada o ⊥ parsea.
 *
 * `readFileSync(0)` y ⊥ un stream async: un hook es un proceso corto y sincrono, y con
 * `process.stdin.on('data')` el proceso puede terminar antes de recibir todo.
 */
function leerPayloadDeHook() {
  let crudo
  try {
    crudo = fs.readFileSync(0, 'utf8')
  } catch {
    // Sin stdin conectado (corrida a mano, o el host ⊥ lo adjunto).
    return null
  }

  if (!crudo || !crudo.trim()) return null

  try {
    const payload = JSON.parse(crudo)
    return payload && typeof payload === 'object' ? payload : null
  } catch {
    return null
  }
}

/** Normaliza separadores: en Windows llegan con `\` y los regex del repo usan `/`. */
function normalizar(valor) {
  return String(valor).replace(/\\/g, '/')
}

/**
 * Todos los campos del payload que pueden nombrar una ruta.
 *
 * Se miran `tool_input` (donde vive de verdad) Y la raiz, para que el hook siga andando
 * si el host cambia la forma del payload o si alguien lo invoca a mano para probarlo.
 */
function camposDeRuta(payload) {
  const entrada = (payload && payload.tool_input) || {}
  return [
    entrada.file_path,
    entrada.path,
    entrada.pattern,
    entrada.notebook_path,
    payload.file_path,
    payload.path,
    payload.pattern,
  ]
    .filter(Boolean)
    .map(normalizar)
}

/** La ruta principal del payload (la de Write/Edit). Cadena vacia si ⊥ hay. */
function rutaDelPayload(payload) {
  const entrada = (payload && payload.tool_input) || {}
  return normalizar(entrada.file_path || payload.file_path || '')
}

module.exports = {
  leerPayloadDeHook,
  camposDeRuta,
  rutaDelPayload,
}
