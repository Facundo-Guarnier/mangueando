import { render, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'

/**
 * La caché de TanStack Query ⊥ debe sobrevivir al cambio de usuario.
 *
 * RLS filtra **en el request**: ⊥ sabe nada de una caché que ya tiene las filas adentro.
 * `signOut()` cierra la sesión de Supabase y deja el `QueryCache` intacto ∴ el próximo login en esa
 * pestaña pinta los datos de la **cuenta anterior** —filas reales, nombres reales, en un
 * dispositivo compartido— hasta que cada query refetchee.
 *
 * 🔴 **El modo de falla ⊥ se ve mirando la pantalla del que lo prueba**: hay que loguearse con dos
 * cuentas distintas en la misma pestaña, y ahí ya es tarde. Por eso va un test.
 *
 * ⚠️ Este test asierta sobre **los datos**, ⊥ sobre un spinner. Es deliberado: el mutante que
 * cambia `clear()` por `invalidateQueries()` **pasaría** una aserción de "está recargando" —
 * invalidar marca stale y refetchea solo las queries ACTIVAS (verificado en el código instalado,
 * `queryClient.js:160`: el `type` por defecto es `'active'`). Los bytes siguen en memoria y una
 * query inactiva ⊥ se refetchea nunca. La única pregunta que distingue los dos casos es
 * **¿siguen los datos ahí?**
 *
 * 🔗 `guarnold-hub/base-proyectos/docs/guides/estado-remoto-tanstack-query.md` §1 · `guarnold-hub/base-proyectos/docs/principles/chequeos-que-mienten.md`
 */

const { authMock, emitir } = vi.hoisted(() => {
  let escucha: ((evento: string, sesion: unknown) => void) | null = null
  return {
    authMock: {
      getSession: vi.fn(async () => ({ data: { session: null } })),
      onAuthStateChange: vi.fn((f: (evento: string, sesion: unknown) => void) => {
        escucha = f
        return { data: { subscription: { unsubscribe: vi.fn() } } }
      }),
      signOut: vi.fn(async () => ({ error: null })),
      signInWithPassword: vi.fn(async () => ({ error: null })),
    },
    emitir: (evento: string, sesion: unknown) => escucha?.(evento, sesion),
  }
})

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: authMock,
    functions: { invoke: vi.fn(async () => ({ data: null, error: null })) },
  },
  SUPABASE_URL: 'http://localhost:54321',
  SUPABASE_PUBLISHABLE_KEY: 'anon',
}))

describe('caché entre cuentas', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('el `SIGNED_OUT` vacía la caché: los datos de la cuenta anterior ⊥ quedan en memoria', async () => {
    const { default: App } = await import('@/App')
    const { queryClient } = await import('@/App')

    render(<App />)

    // Espera a que el listener de auth esté montado: sin esto se emitiría al vacío y el test
    // pasaría por ⊥ haber ejecutado nada — un falso verde de manual.
    await waitFor(() => expect(authMock.onAuthStateChange).toHaveBeenCalled())

    // Datos de la cuenta A ya cacheados, como si el usuario hubiera navegado la app.
    const CLAVE = ['notas', 'lista'] as const
    queryClient.setQueryData(CLAVE, [{ id: 'nota-1', titulo: 'Sueldo de septiembre' }])
    expect(queryClient.getQueryData(CLAVE)).toBeDefined()

    emitir('SIGNED_OUT', null)

    await waitFor(() => {
      expect(
        queryClient.getQueryData(CLAVE),
        'los datos de la cuenta anterior siguen en la caché después del logout: el próximo login ' +
          'en esta pestaña los pinta. Es una fuga entre cuentas, y `invalidateQueries` ⊥ la tapa.'
      ).toBeUndefined()
    })
  }, 30_000)
})
