# tools/errores — error reporting that ⊥ leak the user's data

Copy `index.ts` into `src/errores/`, the test into `tests/unit/errores/`. Hook it from your
ErrorBoundary's `componentDidCatch`. ⊥ import from here.

| File | Copy to | What it solves |
|---|---|---|
| `index.ts` + `errores.test.ts` | `src/errores/` + `tests/unit/errores/` | Reporting a crash **without shipping the user's data with it** |
| `causa-de-error.ts` + `causa-de-error.test.ts` | `src/lib/` + `tests/unit/lib/` | A failed query → the **cause that changes what the user can do** (`sin-conexion`, `servidor`, `sin-permiso`, `no-existe`, `desconocida`) |
| `errores-edge.ts` + `errores-edge.test.ts` | `src/lib/` + `tests/unit/lib/` | The Edge Function's real message reaching the screen instead of supabase-js's constant |

## `errores-edge.ts` — the second one, in one paragraph

`supabase.functions.invoke` ⊥ read the body of a 4xx: `error.message` is always
`"Edge Function returned a non-2xx status code"` and the actual response sits unread in
`.context`. Every careful message your function returns ("no API key configured — go to Settings")
dies there. Worse, `error.message ?? 'fallback'` ⊥ falls back: the constant is truthy ∴ **your
fallbacks never show either**. Detail: `estados-y-errores.md` (`guarnold-hub/base-proyectos/docs/guides/estados-y-errores.md`).

⚠️ The body is readable **once** — a `Response` ⊥ be read twice. If something else already read it,
the helper returns the caller's fallback instead of throwing.

## `causa-de-error.ts` — why it's here and ⊥ in the UI registry

The registry's `estado-error` item **shows** a cause; it ⊥ knows how to get one, on purpose: which status or Postgres code
means what depends on the backend, and the registry is backend-neutral. This is the other half. It imports the `CausaError`
type from the item ∴ install `estado-error` first (`guarnold-hub/base-proyectos/docs/guides/registro-de-ui.md`).

```tsx
if (isError) return <EstadoError causa={causaDeError(error)} error={error} onReintentar={refetch} />
```

⚠️ For the state of a **screen**, ⊥ for the login: there the message is generic on purpose.

Doc: `observabilidad-produccion.md` (`guarnold-hub/base-proyectos/docs/guides/observabilidad-produccion.md`).

## The point ⊥ the sending. It's what ⊥ gets sent.

An error reporter is the **easiest place** for user data to leak and the **least inspected**:
nobody reads what it ships, everyone assumes "it's just the stack".

It isn't:

| Source | What rides along |
|---|---|
| Supabase `PostgrestError` | the **detail of the failing row** — i.e. the note's content |
| A provider's 401 | the `Authorization` header, token included |
| Any `new Error(\`no encontré ${email}\`)` | the address |

Unlike analytics, you ⊥ type the payload here — an error is an error. ∴ the defence is
**redaction**, ⊥ prevention: JWTs, prefixed tokens, `Bearer` headers, emails.

### ⚠️ Cover `_` **and** `-` in token prefixes

Supabase uses `sbp_`, GitHub `ghp_` — but OpenAI/OpenRouter use `sk-`. The first version of this
file only matched `_`, so **an LLM key inside an error message went through clean**. The test caught
it; the review didn't.

## Other decisions worth keeping

- **Trim the stack to ~5 lines.** A minified bundle's stack is hundreds of `vendor.js` frames that
  say nothing without source maps, and multiply what you ship.
- **⊥ mutate the original error.** Whoever caught it still needs it to decide what to do.
- **Always log to console**, provider or not. If remote reporting isn't configured, the error ⊥
  allowed to disappear — swallowing it is the failure this module exists to prevent.
- **If the provider throws, ⊥ propagate.** A reporter that breaks turns a handled error into an
  unhandled one.

## Testing it: mind the pre-commit hook

A realistic JWT in the test file makes `gitleaks` reject the commit — **correctly**, it's
secret-shaped. Use a **low-entropy** fake that still matches your redaction pattern, rather than
adding a `.gitleaksignore` entry: better no credential-shaped string at all than an exception.

## Turning it on: where the provider gets registered

The layer works with **no provider** — that's tested, ⊥ an accident: `capturar()` and
`reportarError()` no-op (or console-log) when none is set. So the app runs fine before the account
exists, and this README ⊥ leave you guessing where the switch is.

**One call, at the entry point** (`src/main.tsx`), BEFORE the first render:

```ts
// src/main.tsx — before createRoot(...).render(...)
if (import.meta.env.VITE_<CLAVE>) {
  configurar<X>(adaptador<X>(import.meta.env.VITE_<CLAVE>))
}
```

Three things that ⊥ are style:
- **Guarded by the env var.** No key = no provider = the app behaves exactly as today. A build
  without the variable ! ⊥ break.
- **At the entry point, ⊥ inside a component.** A provider registered in a `useEffect` misses
  everything that happened before that component mounted — including the errors of the boot itself.
- **The key is a `VITE_` var ∴ it ships in the bundle.** That's fine for a public write-only key
  (PostHog, Sentry DSN) and ⊥ fine for anything else. 🔗 `gestion-de-secretos.md`.
