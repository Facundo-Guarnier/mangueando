#!/usr/bin/env node
/**
 * El changelog que ve el usuario final ⊥ debe contar por qué algo estaba mal.
 *
 * ## 🔴 Por qué ⊥ se genera desde los mensajes de commit
 *
 * Dicen cosas como *"fix: RLS en tasks permitía apuntar a un proyecto ajeno"*. Publicar eso es
 * **un boletín de vulnerabilidades con fecha**, y encima ordenado. Se escribe a mano, en lenguaje
 * de producto: **qué cambió para el usuario, nunca por qué estaba mal antes**.
 *
 * ## ⚠️ Cómo se eligieron las palabras (y las que se descartaron)
 *
 * La primera versión de esta idea prohibía `token` y `policy`. **Ese chequeo se apaga solo**: son
 * palabras legítimas de producto —*"tu sesión expiró"*, *"política de privacidad"*, *"token de
 * invitación"*— ∴ falsos positivos garantizados sobre texto que está bien.
 *
 * Un chequeo que grita sobre lo correcto se desactiva, y ahí deja de proteger de lo que sí importa.
 * 🔗 `guarnold-hub/base-proyectos/docs/principles/chequeos-que-mienten.md` — la misma lección que costó el barrido de docs que
 * gritaba 41 veces.
 *
 * ∴ acá solo entran términos que **⊥ tienen un uso de producto plausible** en un changelog. Si uno
 * empieza a dar falsos positivos, **se saca y se anota por qué** — ⊥ se le agrega una excepción.
 */

import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ARCHIVO = resolve(process.cwd(), process.argv[2] ?? 'CHANGELOG-USUARIOS.md')

/**
 * Cada término con el motivo por el que ⊥ tiene lectura inocente en un changelog de producto.
 * Sin el motivo escrito, dentro de seis meses alguien lo saca "porque molesta".
 */
const PROHIBIDAS = [
  ['RLS', 'nombra el mecanismo de permisos de la base: describe la superficie de ataque'],
  ['XSS', 'nombra una clase de vulnerabilidad'],
  ['CSRF', 'idem'],
  ['SQL injection', 'idem'],
  ['inyección de SQL', 'idem'],
  ['CVE-', 'apunta a la vulnerabilidad publicada y a su explotación'],
  ['service_role', 'nombra la credencial de mayor privilegio del proyecto'],
  ['vulnerabilidad', 'convierte la entrada en un aviso de que había una'],
  ['exploit', 'idem'],
  ['bypass', 'idem'],
  ['escalada de privilegios', 'idem'],
  ['sin autenticar', 'describe cómo se llegaba sin sesión'],
  // Vocabulario de implementación: el usuario ⊥ tiene nada que hacer con estos nombres.
  ['auth.uid', 'nombra la función de la base que compara con el usuario: es código, ⊥ producto'],
  ['supabase.co', 'expone la URL de infraestructura del proyecto'],
  ['VITE_', 'nombra una variable de entorno del build'],
  ['.env', 'nombra el archivo de configuración con secretos'],
  ['src/', 'expone una ruta del código fuente'],
  ['edge function', 'nombra la infraestructura interna del backend'],
  ['```', 'bloque de código: es texto de desarrollo, ⊥ de producto'],
]

/**
 * ⚠️ Estas se evaluaron y se DESCARTARON, y queda escrito para que ⊥ se reintenten:
 *
 * | Término | Por qué ⊥ está |
 * |---|---|
 * | `token` | *"el token de invitación caducaba antes de tiempo"* es lenguaje de producto correcto |
 * | `policy` / `política` | *"política de privacidad"* |
 * | `admin` | *"el panel de administración ahora muestra…"* |
 * | `seguridad` | *"mejoras de seguridad"* es la frase estándar y **deseable**: dice que hubo un arreglo sin decir cuál |
 */

if (!existsSync(ARCHIVO)) {
  console.error(
    [
      '',
      '✖ ⊥ existe ' + ARCHIVO,
      '',
      '   El changelog de usuarios se escribe a mano. Si el proyecto ⊥ lo tiene todavía, este',
      '   chequeo ⊥ debería estar cableado: un gate que falla por un archivo que nadie decidió',
      '   crear se saltea, y un gate que se saltea ⊥ es un gate.',
      '',
    ].join('\n')
  )
  process.exit(1)
}

const lineas = readFileSync(ARCHIVO, 'utf8').split('\n')
const hallazgos = []
let revisadas = 0

// El preámbulo (antes del primer `## `) es nota para el dueño: la app lo corta
// (`cuerpoDelChangelog` en NovedadesPage). Pasado ese punto TODO se publica, citas incluidas.
let enPreambulo = true

for (const [i, cruda] of lineas.entries()) {
  const linea = cruda.trim()
  if (linea.startsWith('## ')) enPreambulo = false
  // Los bloques de código ⊥ se saltean: un bloque en el changelog ES el hallazgo (lo marca
  // PROHIBIDAS, abajo).
  if (!linea || (enPreambulo && linea.startsWith('>'))) continue
  revisadas++

  for (const [termino, porQue] of PROHIBIDAS) {
    if (linea.toLowerCase().includes(termino.toLowerCase())) {
      hallazgos.push({ n: i + 1, termino, porQue, texto: linea.slice(0, 90) })
    }
  }
}

// ⊥ es un skip: un changelog vacío ⊥ es un changelog verificado.
// 🔗 guarnold-hub/base-proyectos/docs/principles/chequeos-que-mienten.md §1
if (revisadas === 0) {
  console.error('\n✖ ' + ARCHIVO + ' ⊥ tiene ninguna línea de texto. ⊥ se verificó nada.\n')
  process.exit(1)
}

if (hallazgos.length > 0) {
  console.error('\n✖ El changelog cuenta POR QUÉ algo estaba mal:\n')
  for (const h of hallazgos) {
    console.error('   línea ' + h.n + ' — «' + h.termino + '»: ' + h.porQue)
    console.error('     ' + h.texto)
    console.error('')
  }
  console.error('   Reescribilo en lenguaje de producto: QUÉ cambió para el usuario.')
  console.error('   «Mejoras de seguridad» es una entrada válida y completa.\n')
  process.exit(1)
}

console.log(
  '✓ Changelog OK — ' + revisadas + ' líneas revisadas, sin vocabulario técnico sensible.'
)
