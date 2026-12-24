/**
 * Traer un conjunto COMPLETO de PostgREST, sin quedarse con la primera página.
 *
 * ## Los dos bugs que resuelve, y los dos son silenciosos
 *
 * 1. **El tope de filas.** PostgREST corta en 1000 por respuesta
 *    (`PGRST_DB_MAX_ROWS=1000`, verificado sobre el contenedor) y ⊥ avisa: devuelve las primeras
 *    1000 con status 200. Una query sin paginar sobre "todo lo del usuario" deja de mostrar datos
 *    a partir de ahí, y ⊥ hay error que buscar.
 *
 * 2. **El error tragado.** Un `PostgrestError` ⊥ tira: viene en `{ data: null, error }`. El patrón
 *    `(res.data ?? [])` lo convierte en **lista vacía**, ∴ "se cayó la query" y "⊥ tenés nada" se
 *    vuelven indistinguibles — justo los dos estados que la UI ! separar.
 *    🔗 `guarnold-hub/base-proyectos/docs/guides/estados-y-errores.md`.
 *
 * Acá se tira. Quien llama ya tiene el `catch` que enciende el estado de error.
 *
 * ## Cómo se usa
 *
 * ```ts
 * const tareas = await traerTodo<Task>('las tareas', (desde, hasta) =>
 *   supabase.from('tasks').select('*').eq('user_id', uid)
 *     .order('position').order('id')   // ⚠️ el desempate ⊥ es opcional
 *     .range(desde, hasta)
 * )
 * ```
 *
 * ⚠️ **El orden ! terminar en una columna única (`id`).** `.range()` sobre una columna ⊥ única
 * (`position`, `created_at`, `title`) es ⊥ determinista entre filas que comparten valor: la misma
 * aparece al final de una página y al principio de la siguiente, y **otra se saltea**.
 * Ya se pagó dos veces en este repo — la paginación del chat y el export.
 * 🔗 `AGENTS.md §3b`.
 */

/** El tope del servidor. Pedir más por página ⊥ sirve: PostgREST recorta igual. */
export const TAMANO_PAGINA = 1000

export async function traerTodo<T>(
  que: string,
  pagina: (desde: number, hasta: number) => PromiseLike<{ data: unknown[] | null; error: unknown }>
): Promise<T[]> {
  const filas: T[] = []

  for (let desde = 0; ; desde += TAMANO_PAGINA) {
    const { data, error } = await pagina(desde, desde + TAMANO_PAGINA - 1)

    if (error) {
      const detalle = (error as { message?: string }).message ?? String(error)
      throw new Error(`No se pudo traer ${que}: ${detalle}`)
    }

    const lote = (data ?? []) as T[]
    filas.push(...lote)

    // Una página incompleta ⊥ puede tener continuación ∴ es el único corte confiable. Con un
    // múltiplo exacto de 1000 se pide una más, que vuelve vacía: es el precio de ⊥ adivinar.
    if (lote.length < TAMANO_PAGINA) return filas
  }
}
