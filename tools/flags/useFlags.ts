import { useEffect, useState } from 'react'
import { supabase } from '@/integrations/supabase/client'

/**
 * Kill switch: apagar una feature rota **sin build, sin CI y sin revert**.
 *
 * Convierte 3-5 minutos de app rota en 10 segundos. Ese es el valor entero de la pieza — ⊥ el
 * rollout por porcentaje, que es otra cosa y necesita otro aparato.
 *
 * ## 🔴 Por qué ⊥ es una variable `VITE_`
 *
 * Medido en el piloto (2026-09-06): el valor de un `VITE_*` queda **literal en el bundle** — un
 * `grep` del ref de Supabase lo encuentra en `dist/assets/index-*.js`. ∴ apagar algo con un `VITE_`
 * exige **build + deploy**, que es exactamente lo que un kill switch existe para evitar.
 *
 * `VITE_` sirve para decidir en BUILD (qué se compila). ⊥ sirve para apagar en caliente.
 *
 * ## 🔴 Y por qué el contenido de esta tabla es PÚBLICO
 *
 * Los flags se leen con la `anon` key: si la feature rota está en el login, un flag que solo ven
 * los `authenticated` ⊥ sirve para nada. ∴ **cualquiera con DevTools ve la lista entera y su
 * estado**.
 *
 * Un flag apaga algo **roto**, ⊥ esconde algo **secreto**. Lo que decide permisos es RLS. Un flag
 * usado para ocultar una feature con implicancia de seguridad es una feature accesible con un
 * `fetch` a mano.
 */

/** Estado de un flag. `null` = todavía ⊥ se sabe (⊥ es lo mismo que "apagado"). */
export type EstadoFlag = boolean | null

type Flags = Record<string, boolean>

let cache: Flags | null = null
let enVuelo: Promise<Flags> | null = null

/**
 * Una sola lectura por carga de página, compartida por todos los que pregunten.
 *
 * ⊥ se re-consulta sola: un kill switch se acciona y el usuario recarga (o entra el siguiente).
 * Un `setInterval` acá sumaría una query por minuto por usuario para ganar segundos en un caso
 * que pasa dos veces al año.
 */
async function leerFlags(): Promise<Flags> {
  if (cache) return cache
  if (enVuelo) return enVuelo

  // ⚠️ `PostgrestBuilder` es un `PromiseLike`, ⊥ una `Promise`: ⊥ tiene `.finally`. Lo caza el
  // `tsc` del gate (TS2339). Con `await` adentro de una async se resuelve y encima se lee mejor.
  enVuelo = (async () => {
    try {
      const { data, error } = await supabase.from('feature_flags').select('clave, activa')
      // 🔴 `postgrest-js` devuelve `{ data, error }` y ⊥ TIRA. Sin este chequeo, un fallo de red
      // llega como `data: null` y se lee como «⊥ hay flags» — o sea, todo apagado.
      if (error) throw error
      const mapa: Flags = {}
      for (const fila of data ?? []) mapa[fila.clave] = fila.activa
      cache = mapa
      return mapa
    } finally {
      enVuelo = null
    }
  })()

  return enVuelo
}

/**
 * ⚠️ **El default cuando ⊥ se pudo leer es el que decide si esto sirve el día que se usa.**
 *
 * Si la lectura falla —Supabase caído, sin red, RLS mal puesta— y el hook devolviera `false`, la
 * app **se apagaría sola** en el peor momento posible: justo cuando algo ya anda mal. El kill
 * switch se habría convertido en un segundo modo de falla.
 *
 * ∴ ante la duda, la feature queda **como estaba**: `porDefecto`, que es lo que el llamador
 * declara. Apagar es una decisión explícita de una persona, ⊥ un efecto de la red.
 */
export function useFlag(clave: string, porDefecto = true): EstadoFlag {
  const [estado, setEstado] = useState<EstadoFlag>(cache ? (cache[clave] ?? porDefecto) : null)

  useEffect(() => {
    let vivo = true
    leerFlags()
      .then((flags) => {
        if (vivo) setEstado(flags[clave] ?? porDefecto)
      })
      .catch(() => {
        // ⊥ se pudo preguntar ∴ ⊥ se apaga nada. Ver el comentario de arriba.
        if (vivo) setEstado(porDefecto)
      })
    return () => {
      vivo = false
    }
  }, [clave, porDefecto])

  return estado
}

/** Solo para tests: vacía la caché de módulo entre casos. */
export function _resetFlags() {
  cache = null
  enVuelo = null
}
