# tools/analitica — product metrics w/ the privacy rule enforced by TYPES

Copy into `src/analitica/`, the test into `tests/unit/analitica/`. **Rewrite `eventos.ts`** — its
map is an example. ⊥ import from here.

Doc: `metricas-producto.md` (`guarnold-hub/base-proyectos/docs/guides/metricas-producto.md`).

## The rule, and why a comment ⊥ enough

"Never send note content, titles, names or emails to the analytics tool — only IDs" is the kind of
rule everyone agrees with and someone breaks in a hurry. So it ⊥ live in a comment:

```ts
capturar('item_creado', { origen: 'manual', largo: 12 })              // ✅
capturar('item_creado', { origen: 'manual', titulo: nota.title })     // ❌ ⊥ compiles
```

Each event declares **exactly** its fields. A layer taking `Record<string, unknown>` would let the
title through, and there'd be no way to notice: the data would already be on someone else's server.

**The asymmetry is the whole argument.** A lost event costs you one data point. A leaked title is
irreversible — you ⊥ un-send it.

### Runtime guard too

Types ⊥ cover an `as any` or a dynamically built payload. `CLAVES_PROHIBIDAS` blocks those at call
time **and logs**: dropping the event silently would leave the bug alive, and the point ⊥ that it
doesn't leak this once — it's that someone fixes it.

## The funnel test: a declared-but-unemitted event ⊥ error

It produces a funnel reading **0% conversion** at that step — which gets read as a *product*
problem ("users drop off here") when what's missing is instrumentation.

Same shape as Sonar reporting 0% coverage without failing: **a false number is worse than no
number**, because people act on it. `embudo-completo.test.ts` scans the source and fails if any
declared event has no `capturar()` anywhere — and in the other direction too, catching a
`capturar('evento_viejo')` that outlived a rename and ships data nobody reads.

⚠️ **It strips comments before scanning.** The first version ⊥, and when a `capturar()` was
commented out to test it, **it still passed** — the text was still in the file. It was checking the
line was *written*, ⊥ that it runs: exactly the hole it existed to close.

## ⊥ coupled to a provider

PostHog (or whatever) is an adapter behind `ProveedorAnalitica`. With none configured, `capturar()`
does nothing and ⊥ fail; if the provider throws, the exception ⊥ propagate.

> **A metric that breaks the user's action is worse than not having the metric.**

## Wiring events: two traps

- **Measure the length, ⊥ the content.** `largo: content.length` separates a quick capture from a
  brain-dump without the text ever leaving the machine.
- **Emit the value action on the TRANSITION, ⊥ on every update.** `if (nuevo === 'done' && anterior
  !== 'done')`. Without the second half, dragging an already-finished item counts again and the
  metric lies **upward** — the direction nobody questions.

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
