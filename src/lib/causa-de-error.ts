import type { CausaError } from '@/components/estado-error'

/**
 * Traduce lo que devolvió una consulta a **la causa que cambia qué puede hacer el usuario**.
 *
 * Sin esto cada pantalla decide a mano, y el resultado medible es que **ninguna decide**: todas
 * caen en un mensaje único, o directamente ⊥ muestran el error. 🔗 `estado-error.tsx`.
 *
 * ⚠️ Esto es para el **estado de una pantalla**, ⊥ para el login: ahí el mensaje se vuelve
 * deliberadamente genérico para ⊥ filtrar si una cuenta existe (🔗 `src/lib/error-de-login.ts`).
 * Son objetivos opuestos y por eso son dos funciones: acá queremos ser **específicos** —el usuario
 * ya está adentro y mirando SUS datos— y allá queremos **⊥ distinguir nada**.
 */
export function causaDeError(error: unknown): CausaError {
  if (!error) return 'desconocida'

  // Lo primero, porque gana sobre cualquier código: si ⊥ hubo red, ⊥ hubo respuesta que clasificar.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'sin-conexion'

  const e = error as { status?: number; code?: string; message?: string }
  const mensaje = (e.message ?? '').toLowerCase()

  if (mensaje.includes('fetch') || mensaje.includes('network')) return 'sin-conexion'

  // 🔴 El 403 de PostgREST ⊥ siempre es "⊥ tenés permiso" explícito: con RLS, una fila ajena
  // aparece como INEXISTENTE (la policy la filtra antes) ∴ el 403 llega cuando la operación
  // entera está prohibida, y el "⊥ existe" llega como 0 filas. Los dos casos están cubiertos,
  // pero por caminos distintos: este y el estado vacío.
  if (e.status === 401 || e.status === 403 || e.code === '42501') return 'sin-permiso'
  if (e.status === 404 || e.code === 'PGRST116') return 'no-existe'
  if (typeof e.status === 'number' && e.status >= 500) return 'servidor'

  return 'desconocida'
}
