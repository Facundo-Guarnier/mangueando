# tools/react — ready-to-copy React pieces

Components that solve a problem every app in this stack has. Copy into `src/`, ⊥ import from here.

| File | Copy to | What it solves |
|---|---|---|
| `ErrorBoundary.tsx` | `src/components/` | A render error unmounts the tree: the user sees a **white screen** and the message dies in their console. Nobody finds out. |
| `ErrorBoundary.test.tsx` | `tests/unit/components/` | Exercises it with a component that **actually throws** — including that *Retry* remounts. |

Needs the `button` item of the UI registry (`guarnold-hub/base-proyectos/docs/guides/registro-de-ui.md`) and
`tools/errores/`.

Doc: `estados-y-errores.md` (`guarnold-hub/base-proyectos/docs/guides/estados-y-errores.md`).

## Wiring it: two levels

```tsx
// main.tsx — last net: a provider or the shell breaking
createRoot(el).render(
  <ErrorBoundary nombre="raiz">
    <App />
  </ErrorBoundary>
)
```

```tsx
// App.tsx — per route, so one page ⊥ takes down nav/sidebar
function RutasConBoundary({ children }) {
  const { pathname } = useLocation()
  return <ErrorBoundary key={pathname} nombre={`ruta ${pathname}`}>{children}</ErrorBoundary>
}
```

### ⚠️ `key={pathname}` is the part that makes it work

**An ErrorBoundary ⊥ clear itself.** Without the key, after one error the user navigates elsewhere
and **still sees the fallback** — the whole app looks broken when only one page was.

### ⚠️ What it does ⊥ catch

Render only. **⊥** event handlers, **⊥** `setTimeout`, **⊥** rejected promises. Those need their own
`try/catch`. Adding the boundary and assuming everything is covered is worse than not having it.

### Where the reporter goes

`componentDidCatch` is the **only** place a render crash is interceptable → that's where Sentry (or
whatever) hooks in. Until then it logs. **⊥ swallow it**: a failure is information.

---

## `cache-entre-cuentas.test.tsx` — la caché ⊥ debe sobrevivir al cambio de usuario

Copiar a `tests/unit/`. Necesita que el `queryClient` se exporte y que el `clear()` viva en el
listener de auth del boot 🔗 `guarnold-hub/base-proyectos/docs/guides/estado-remoto-tanstack-query.md` §1.

RLS filtra **en el request**: ⊥ sabe nada de una caché que ya tiene las filas adentro. `signOut()`
cierra la sesión de Supabase y deja el `QueryCache` intacto ∴ el próximo login en esa pestaña pinta
los datos de la **cuenta anterior**. Es una fuga entre cuentas en un dispositivo compartido, con la
suite en verde.

🔴 **El test asierta sobre los DATOS, ⊥ sobre un spinner**, y esa elección es todo el test.
Medido con dos mutantes contra el piloto:

| Mutante | Resultado |
|---|---|
| sacar el `clear()` | 🔴 rojo — `expected [ { id: 1, … } ] to be undefined` |
| `invalidateQueries()` en vez de `clear()` | 🔴 rojo, **con los mismos datos adentro** |

El segundo es el que importa: `invalidateQueries` marca stale y refetchea solo las queries
**activas** (verificado en el código instalado, `queryClient.js:160` — el `type` por defecto es
`active`). Los bytes siguen en memoria y una query inactiva ⊥ se refetchea nunca. Una aserción de
*"está recargando"* **pasaría** ese mutante ∴ ⊥ protegería nada.

⚠️ El test espera a que `onAuthStateChange` haya sido llamado antes de emitir. Sin eso emitiría al
vacío y pasaría por ⊥ haber ejecutado nada.
