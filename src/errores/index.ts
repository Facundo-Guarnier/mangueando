/**
 * Reporte de errores. **⊥ depende de Sentry** — Sentry será un adapter.
 *
 * Misma forma que `@/analitica`, y por la misma razón: lo que cruza este borde puede contener
 * **datos del usuario**. Un stack trace y un mensaje de error arrastran, sin querer, títulos de
 * notas, contenido y a veces tokens.
 *
 * La diferencia con la analítica: acá ⊥ se puede tipar el payload (un error es un error). ∴ la
 * defensa es **redactar** antes de mandar, ⊥ impedir.
 */

export interface Contexto {
  /** Dónde pasó. `raiz`, `ruta /projects`, `edge:<funcion>`… */
  donde?: string
  /** UUID opaco del usuario. **Nunca** el mail. */
  usuarioId?: string
  /** Extras. Se redactan igual que el mensaje. */
  extra?: Record<string, string | number | boolean>
}

export interface ProveedorErrores {
  readonly nombre: string
  reportar(error: Error, contexto: Contexto): void
}

let proveedor: ProveedorErrores | null = null

export function configurarReporteDeErrores(p: ProveedorErrores | null) {
  proveedor = p
}

/**
 * Patrones que ⊥ pueden salir de la máquina, ni siquiera dentro de un mensaje de error.
 *
 * ⊥ es paranoia: un `PostgrestError` de Supabase incluye el **detalle de la fila** que falló, y ahí
 * viaja el contenido de la nota. Un 401 de un proveedor incluye el header con el token.
 */
const REDACCIONES: Array<{ patron: RegExp; con: string }> = [
  // JWTs y tokens tipo `sbp_...`, `sk-...`, `Bearer ...`
  { patron: /eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/g, con: '[JWT]' },
  // Separador `_` Y `-`: Supabase usa `sbp_` y GitHub `ghp_`, pero OpenAI/OpenRouter usan `sk-`.
  // La primera versión solo cubría `_` ∴ una clave de LLM dentro de un mensaje de error salía
  // LIMPIA. Lo encontró el test, ⊥ la revisión.
  { patron: /\b(sbp|sk|pk|ghp|gho|rk)[_-][A-Za-z0-9-]{16,}\b/g, con: '[TOKEN]' },
  { patron: /Bearer\s+[A-Z0-9._-]{16,}/gi, con: 'Bearer [TOKEN]' },
]

/**
 * Un mail, o una palabra cualquiera. El dominio es opcional a propósito: así cada palabra se recorre una
 * sola vez. Exigirlo hacía reintentar desde cada letra, y un mensaje largo sin espacios trababa la pestaña.
 */
const PALABRA_O_MAIL = /[\w.+-]+(?:@[\w-]+\.[\w.]{2,})?/g

/** Aplica las redacciones. Exportada para poder testearla sola. */
export function redactar(texto: string): string {
  let salida = texto
  for (const { patron, con } of REDACCIONES) {
    salida = salida.replace(patron, con)
  }
  return salida.replace(PALABRA_O_MAIL, (hallado) => (hallado.includes('@') ? '[EMAIL]' : hallado))
}

/**
 * Recorta el stack a las primeras líneas.
 *
 * Un stack completo de un bundle minificado son cientos de líneas de `vendor.js`, ⊥ aportan nada
 * sin source maps y multiplican lo que se manda. Las primeras 5 son donde está el problema.
 */
function recortarStack(stack: string | undefined): string | undefined {
  if (!stack) return undefined
  return redactar(stack.split('\n').slice(0, 5).join('\n'))
}

export function reportarError(error: Error, contexto: Contexto = {}): void {
  const limpio = new Error(redactar(error.message))
  limpio.name = error.name
  limpio.stack = recortarStack(error.stack)

  const extraLimpio = contexto.extra
    ? Object.fromEntries(
        Object.entries(contexto.extra).map(([k, v]) => [k, typeof v === 'string' ? redactar(v) : v])
      )
    : undefined

  // Siempre a la consola, haya proveedor o no: si el reporte remoto falla o ⊥ está configurado,
  // el error ⊥ puede desaparecer. Tragárselo es la falla que este módulo existe para evitar.
  console.error(`[error]${contexto.donde ? ` ${contexto.donde}:` : ''}`, limpio)

  if (!proveedor) return

  try {
    proveedor.reportar(limpio, { ...contexto, extra: extraLimpio })
  } catch (e) {
    // Un reporter que rompe convierte un error manejado en uno que ⊥ lo está.
    console.error('[error] el reporter falló:', e)
  }
}
