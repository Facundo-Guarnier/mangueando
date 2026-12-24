import { CLAVES_PROHIBIDAS, type MapaDeEventos, type NombreDeEvento } from './eventos'

/**
 * Capa de analítica. **⊥ depende de PostHog** — PostHog es un adapter.
 *
 * Misma regla que el adapter de LLM: nada con forma del proveedor cruza este borde. Acá importa
 * más todavía, porque lo que cruza son **datos del usuario**: si el call site le habla directo al
 * SDK, ⊥ hay ningún lugar donde verificar qué se manda.
 *
 * Sin proveedor configurado, `capturar()` ⊥ hace nada y ⊥ falla. La app **⊥ puede** romperse por
 * una métrica: es la definición de código que ⊥ vale lo que cuesta.
 */
export interface ProveedorAnalitica {
  readonly nombre: string
  capturar(evento: string, props: Record<string, unknown>): void
  identificar(idUsuario: string): void
  reset(): void
}

let proveedor: ProveedorAnalitica | null = null

export function configurarAnalitica(p: ProveedorAnalitica | null) {
  proveedor = p
}

/**
 * Último cortafuegos antes de que el dato salga de la máquina.
 *
 * Los tipos ya impiden mandar una clave prohibida, pero un `as any` o un payload armado
 * dinámicamente los saltea. Acá se corta **y se avisa**: tirar el evento en silencio dejaría el
 * bug vivo, y el punto ⊥ es que ⊥ salga esta vez sino que alguien lo arregle.
 */
function tieneClaveProhibida(props: Record<string, unknown>): string | null {
  for (const clave of Object.keys(props)) {
    if ((CLAVES_PROHIBIDAS as readonly string[]).includes(clave.toLowerCase())) return clave
  }
  return null
}

export function capturar<E extends NombreDeEvento>(evento: E, props: MapaDeEventos[E]): void {
  const payload = props as Record<string, unknown>

  const prohibida = tieneClaveProhibida(payload)
  if (prohibida) {
    console.error(
      `[analitica] BLOQUEADO "${evento}": la propiedad "${prohibida}" puede contener datos del usuario.`
    )
    return
  }

  // ⊥ hay proveedor (⊥ configurado, o el usuario ⊥ dio consentimiento) → ⊥ pasa nada.
  if (!proveedor) return

  try {
    proveedor.capturar(evento, payload)
  } catch (e) {
    // Una métrica que rompe la acción del usuario es peor que ⊥ tener la métrica.
    console.error('[analitica] falló al capturar:', e)
  }
}

export function identificar(idUsuario: string): void {
  // El `user_id` de Supabase es un UUID opaco: ⊥ revela quién es nadie. Mandar el MAIL como
  // identificador —que es lo que sugiere media documentación de analítica— sí lo haría.
  try {
    proveedor?.identificar(idUsuario)
  } catch (e) {
    console.error('[analitica] falló al identificar:', e)
  }
}

/** Al cerrar sesión. Sin esto, los eventos del próximo usuario se le cuelgan al anterior. */
export function resetearAnalitica(): void {
  try {
    proveedor?.reset()
  } catch (e) {
    console.error('[analitica] falló el reset:', e)
  }
}

export type { MapaDeEventos, NombreDeEvento }
