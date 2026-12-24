import { createClient } from '@supabase/supabase-js'
import { entornoSupabase } from '../tools/scripts/stack-local.mjs'

/**
 * Borra lo que dejaron las corridas anteriores de E2E.
 *
 * ## Por qué hace falta, con el caso que lo costó
 *
 * Los specs crean filas con un prefijo único (`E2E …`) y ⊥ las borraban. Cada corrida sumaba un
 * proyecto más al mismo usuario del seed. El 2026-08-28, tres días después de la primera corrida,
 * la columna "idea" llegó a **13 proyectos** — y el kanban muestra **10 por columna** con un botón
 * "Ver más".
 *
 * ∴ el proyecto recién creado quedaba **fuera de la vista** y `crear un proyecto lo deja visible
 * en la lista` empezó a fallar. ⊥ por un bug de la app ni del test: por basura acumulada.
 *
 * Es el modo de falla caro de los tests que ⊥ limpian: **⊥ fallan cuando se rompen, fallan mucho
 * después**, y el rojo apunta a la feature en vez de a la corrida anterior. La otra mitad, peor,
 * es la simétrica: un test que afirma "hay al menos uno" pasa para siempre gracias a la basura,
 * aunque la feature ya ⊥ funcione.
 *
 * ⚠️ Corre en el **setup**, ⊥ solo en el teardown: si una corrida se cae a la mitad, el teardown
 * ⊥ pasa y la basura queda igual. Limpiar al empezar es lo único que hace la suite repetible.
 */

export const PREFIJO_E2E = 'E2E '

function credencialesLocales() {
  let entorno: Record<string, string>
  try {
    entorno = entornoSupabase()
  } catch (error) {
    throw new Error(`limpieza E2E: ${(error as Error).message}`)
  }
  const url = entorno.API_URL
  // Service role: la limpieza tiene que ver TODO lo que quedó, incluso de otro usuario del seed.
  // Es la base efímera local; esta clave ⊥ sale de la máquina.
  const key = entorno.SERVICE_ROLE_KEY ?? entorno.SECRET_KEY
  if (!url || !key) throw new Error('limpieza E2E: `status -o env` ⊥ devolvió URL/clave.')
  return { url, key }
}

export async function limpiarRastrosE2E(): Promise<{ proyectos: number; notas: number }> {
  const { url, key } = credencialesLocales()
  const db = createClient(url, key, { db: { schema: 'guarnote' } })

  // `like` con el prefijo: ⊥ se toca nada del seed, que ⊥ empieza con `E2E `.
  const { data: proyectos } = await db
    .from('projects')
    .delete()
    .like('title', `${PREFIJO_E2E}%`)
    .select('id')

  const { data: notas } = await db
    .from('global_inbox')
    .delete()
    .like('content', `${PREFIJO_E2E}%`)
    .select('id')

  return { proyectos: proyectos?.length ?? 0, notas: notas?.length ?? 0 }
}
