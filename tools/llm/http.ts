import type { LLMError } from './types.ts'

/**
 * `LLMError` → status HTTP + mensaje para el usuario.
 *
 * Existe porque cada edge function traducía esto a mano y se equivocaba distinto: un 429 del
 * proveedor salía como **500 "AI Gateway error"**, o sea que al usuario se le decía "algo se
 * rompió, reintentá" cuando lo correcto era "esperá unos segundos". El mensaje equivocado
 * produce la acción equivocada — 🔗 `guarnold-hub/base-proyectos/docs/guides/estados-y-errores.md`.
 *
 * El mensaje que sale acá **⊥ incluye el cuerpo del proveedor**: puede traer el prompt, y el
 * prompt lleva contenido del usuario. Ese detalle va al log (`error.message`), ⊥ a la respuesta.
 */
export function httpDeLLMError(error: LLMError): { status: number; error: string } {
  switch (error.kind) {
    case 'rate_limit':
      return { status: 429, error: 'Demasiadas consultas seguidas. Esperá unos segundos.' }
    case 'no_credits':
      return { status: 402, error: 'Créditos de IA agotados.' }
    case 'auth':
      // 400 y ⊥ 401: el 401 de esta API significa "vos ⊥ estás logueado", que es otra cosa.
      // Acá el que ⊥ sirve es la API key del proveedor, y con BYOK la cargó el usuario.
      return { status: 400, error: 'La API key de IA no es válida. Revisala en Configuración.' }
    case 'bad_request':
      // Bug nuestro: la request salió mal armada. ⊥ hay nada que el usuario pueda hacer.
      return { status: 500, error: 'Error interno armando la consulta de IA.' }
    case 'canceled':
      // 499 (convención de nginx: "el cliente cerró"): ⊥ es un error del servidor ni del pedido.
      return { status: 499, error: 'Consulta de IA cancelada.' }
    case 'network':
    case 'provider_error':
    case 'malformed_response':
      return { status: 502, error: 'El proveedor de IA no está respondiendo bien. Probá de nuevo.' }
  }
}
