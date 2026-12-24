/**
 * Rescata el mensaje que la edge function REALMENTE devolvió.
 *
 * `supabase.functions.invoke` ⊥ tira el cuerpo de un 4xx/5xx: devuelve un `FunctionsHttpError`
 * cuyo `.message` es siempre la misma constante —**"Edge Function returned a non-2xx status
 * code"**— y deja la respuesta de verdad en `.context`, sin leer.
 *
 * Usar `error.message` a secas cambia un mensaje accionable por uno inútil. Casos reales de este
 * repo, todos escritos con cuidado del lado del servidor y ninguno visible para el usuario:
 *
 * - `"No tienes una API Key de OpenRouter configurada. Ve a Configuración para añadirla."`
 * - `"Faltan configurar los modelos para Evaluador y Redactor en Enrutamiento inteligente."`
 *
 * El usuario veía la constante en un toast rojo y ⊥ tenía forma de saber qué hacer. El chequeo del
 * servidor existía, funcionaba, y ⊥ decía nada.
 */

/** Un `Response` ya recibido, que es lo que `FunctionsHttpError` guarda en `.context`. */
function tieneCuerpoLeible(valor: unknown): valor is { text: () => Promise<string> } {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    'text' in valor &&
    typeof (valor as { text: unknown }).text === 'function'
  )
}

/** Recorta lo que se muestre: un HTML de error de proxy son kilobytes ⊥ legibles en un toast. */
const MAX_LARGO = 300

function delCuerpo(texto: string): string | null {
  const limpio = texto.trim()
  if (!limpio) return null

  try {
    const cuerpo = JSON.parse(limpio) as Record<string, unknown>
    // `message` primero: en este repo `error` suele traer el código (`MODEL_NOT_CONFIGURED`) y
    // `message` la explicación. Si solo hay `error` y es texto, sirve igual.
    for (const clave of ['message', 'error']) {
      const valor = cuerpo?.[clave]
      if (typeof valor === 'string' && valor.trim()) return valor.trim().slice(0, MAX_LARGO)
    }
    return null
  } catch {
    // ⊥ era JSON: puede ser un texto plano útil o un HTML de gateway. Si parece markup, ⊥ sirve.
    if (limpio.startsWith('<')) return null
    return limpio.slice(0, MAX_LARGO)
  }
}

/**
 * Devuelve el mensaje más útil disponible para un error de `functions.invoke`.
 *
 * ⚠️ Lee el cuerpo de `.context` **una sola vez** (un `Response` ⊥ se puede leer dos veces).
 * Llamar a esta función dos veces con el mismo error devuelve el fallback la segunda.
 */
export async function mensajeDeErrorDeFuncion(error: unknown, fallback: string): Promise<string> {
  const contexto = (error as { context?: unknown } | null)?.context

  if (tieneCuerpoLeible(contexto)) {
    try {
      const delServidor = delCuerpo(await contexto.text())
      if (delServidor) return delServidor
    } catch {
      // Cuerpo ya consumido, o la red se cortó al leerlo. Se sigue con lo que haya.
    }
  }

  const mensaje = (error as { message?: unknown } | null)?.message
  // La constante de supabase-js ⊥ le dice nada a nadie: vale menos que el fallback del llamador.
  if (typeof mensaje === 'string' && mensaje.trim() && !mensaje.includes('non-2xx status code')) {
    return mensaje.trim().slice(0, MAX_LARGO)
  }

  return fallback
}
