# Mocks de Supabase, AuthContext y RLS

## Mock de Supabase: patrón obligatorio (ESM)

`vi.mock()` se hoistea antes de las declaraciones `const`. Sin `vi.hoisted()` las variables quedan en la
zona muerta temporal y el test falla con `ReferenceError`. Por eso el mock se define así:

```ts
const { mockGetSession, mockSchema, mockFrom, chain } = vi.hoisted(() => {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn(),
    single: vi.fn(),
    upsert: vi.fn().mockReturnThis(),
  }
  const mockFrom = vi.fn().mockReturnValue(chain)
  const mockSchema = vi.fn().mockReturnValue({ from: mockFrom })
  const mockGetSession = vi.fn()
  return { mockGetSession, mockSchema, mockFrom, chain }
})

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { getSession: mockGetSession },
    schema: mockSchema,
  },
}))

// Importar DESPUÉS de vi.mock()
import { useMyHook } from '@/hooks/useMyHook'
```

Re-enganche en `beforeEach`, después de `vi.clearAllMocks()`, porque `clearAllMocks` borra las
implementaciones:

```ts
beforeEach(() => {
  vi.clearAllMocks()
  mockSchema.mockReturnValue({ from: mockFrom })
  mockFrom.mockReturnValue(chain)
})
```

El objetivo del mock es comprobar cómo el componente **reacciona**, no que Supabase funcione. Camino
bueno: `{ data, error: null }`. Camino malo: `{ data: null, error }`.

## Helpers de respuesta

```ts
// handlers.ts, en la carpeta de mocks que use el repo
export const mockSuccess = <T>(data: T) => ({ data, error: null })
export const mockError = (message: string) => ({ data: null, error: { message } })
export const mockList = <T>(items: T[]) => ({ data: items, error: null })
```

## Mock de AuthContext (gating por rol)

```ts
const mockUseAuth = vi.fn()
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => mockUseAuth() }))
```

Un test por rol relevante. Los roles del proyecto se pasan como objeto (ejemplo:
`{ isSuperadmin, isInternal, internalUser, carrier }`).

## Fechas

La lógica de fechas va en `src/lib/fechas.ts` (`utils.ts` es del registro de UI: cada actualización lo reemplaza). En el test, fijar `vi.setSystemTime(new Date('2026-05-29'))`
en `beforeEach` y llamar `vi.useRealTimers()` en `afterEach`.

## Prerrequisitos de los tests RLS

1. Docker disponible: el del server, a través de `supa` (`guarnold-hub/docs/docker-en-el-server.md`). Docker no se instala ni se prende en la PC; sin acceso al server no hay tests RLS ni E2E completos (nunca un Docker propio ni `supabase` local).
2. `supa start` (solo local; nunca contra la nube).
3. Obtener la anon key local: `supa status --output json` → campo `ANON_KEY`.
4. Correr con la configuración y la carpeta que el repo use para RLS (ver sus scripts en `package.json` y su
   `vitest.config`), pasando `VITE_SUPABASE_ANON_KEY=<key>`.

Usar valores de enum válidos. Ejemplo: `tasks.status` acepta `"planning" | "todo" | "doing" | "qa" | "done"`.
Nunca `"pending"`.

En CI, los tests RLS y E2E corren solo en PR hacia `main`. El orden es: unit e integración
(`npx vitest run`), luego RLS (el script del repo), luego E2E (`npx playwright test`).
