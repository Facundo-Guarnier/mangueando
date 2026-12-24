# tools/edge — the invariant that keeps an edge function from being public

Copy `edge-functions-auth.test.ts` to `tests/unit/scripts/`. It reads `supabase/config.toml` and
the functions on disk — **no** DB, no network, runs in the unit suite.

| File | What it is |
|---|---|
| `edge-functions-auth.test.ts` | Three static checks: every function w/ `verify_jwt = false` authenticates in its own code · no function accepts a literal default for a secret · every env var a function reads is **documented** |

## What `verify_jwt = false` actually does

It turns off the check the **platform** runs before invoking your function. Legitimate — you need it
when the function wants the raw header, or serves a flow that happens *before* login. But it moves
the responsibility inside the code, and there it's a thing somebody has to remember.

Forget it once and the function is **callable by anyone on the internet**. On an LLM-backed function
that's someone else's credit card burning tokens; on one that talks to an external service, it's
access with *your* credential.

The failure mode is the expensive kind: ⊥ a broken test, ⊥ a failed build, ⊥ an error anywhere.
You find out from the bill.

## Why it's a test and ⊥ a review item

A review catches it the day someone looks. This catches it the day it's written — and it's ~40
lines with no infrastructure. Measured on the source repo: 3 of 6 functions had `verify_jwt = false`
and all 3 authenticated correctly, so the test found **nothing**. That's the point: it's for the
fourth one.

⚠️ **It's a STATIC check and says so.** It looks for an `auth.getUser()` call. It ⊥ prove the check
is correct, or that it stops the request. It distinguishes *there is a check* from *there is none* —
the jump that matters. The rest is review.

## The second check: a secret with a literal default is a public password

```ts
const secret = Deno.env.get("WEBHOOK_SECRET") || "local_webhook_secret"   // ⓧ
```

Reads like a dev convenience. What it does in a deploy where that variable was never set is accept
**a constant written in the repo** as the valid credential. In the pilot, behind that check sat a
path running with `service_role` that resolved the row's owner and spent *their* LLM API key — on a
function with `verify_jwt = false`, so the platform filtered nothing first.

Three things made it invisible, and they generalize:

1. **It works.** With the default in place the system behaves correctly ∴ nothing fails, ever.
2. **The variable was documented nowhere** — ⊥ in `.env.example`, ⊥ in any doc. Its only two
   mentions in the whole repo were the fallbacks themselves, on both sides (function and SQL
   trigger).
3. The doc that described the flow called it *"the secure webhook key"*. Prose asserting a property
   the code ⊥ have.

**Fail closed**: no env var → ⊥ privileged path, and log why. The check here greps for
`Deno.env.get("X") || "literal"` (and `??`) where `X` matches `SECRET|TOKEN|PASSWORD|API_KEY|PRIVATE`.

⚠️ Then **document the variable** — a fail-closed check with an undocumented variable trades a
silent hole for a silent outage.

## The third check: an env var nobody wrote down ⊥ exist

Point the test at whatever file is your deploy checklist (`docs/…-tokens.md`, `SETUP.md`) and fail
when a function reads a variable that ⊥ appear there. Skip the ones the platform injects
(`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).

Sounds like tidiness. It isn't: in the pilot the same run flagged **four** undocumented variables,
and two of them were the entire security of a path:

| Variable | What it held up |
|---|---|
| `WEBHOOK_SECRET` | The only thing between the internet and a `service_role` path |
| `WEBAUTHN_ALLOWED_ORIGINS` | WebAuthn's `expectedOrigin` — which fell back to the request's **own `Origin` header**, i.e. the check compared the value against itself |

Both had defaults ∴ **everything worked**. The variable existing nowhere but in its own fallback is
what made it survive: ⊥ in the env example, ⊥ in the deploy doc, ⊥ in setup. Nobody deploying the
project had a way to know it existed.

⚠️ Order matters when you fix one of these: **document + set the variable first, deploy the
fail-closed version second.** Backwards, you trade a silent hole for a silent outage — and the
outage lands on the user, ⊥ on you.

## A fourth check, evaluated and ⊥ shipped: "every service-role query filters by user_id"

Tempting, and it's the right instinct: `service_role` bypasses RLS ∴ inside an Edge Function the
`.eq("user_id", …)` **is** the whole access control. One missing filter is invisible.

Measured on the pilot before writing it: **26 service-role query chains, 13 without a `user_id`
filter** — and reading all 13, every one is correct. The reason is a pattern worth naming, ⊥ a
coincidence:

> **Validate at the boundary, derive inside.** The entry point fetches the row with
> `.eq("id", idDelCliente).eq("user_id", userId)`; from there on, the ids it hands downstream are
> already proven to belong to that user, and re-filtering would be noise.

∴ the check would flag 13 correct lines on day one. A checker that cries wolf gets turned off, and
off it protects nothing — the same failure this whole folder documents, entering through the side
door. **⊥ reintentarlo**: what makes those 13 correct lives in the *call graph*, ⊥ in the line.

What ⊥ replace it: reading the entry points. There are few, they're the same ones that already need
review for `verify_jwt`, and the question at each is one sentence — *does the id reaching this
service-role query come from a row this user was proven to own?*

## Prove it before trusting it

Add a `verify_jwt = false` section for a function that ⊥ authenticate, and confirm the test fails
naming it. Then revert. A green security test nobody saw go red is a claim, ⊥ evidence.

**⚠️ ⊥ theoretical — it happened writing the second check.** It shipped green, and stayed green with
the bug put back. The cause: `/…|PASS)/i` was written through a script that turned `` into a
literal **backspace byte (0x08)** — invisible in the editor, in the diff and in the review. The
regex could ⊥ match anything ∴ the test was structurally incapable of failing. It read as evidence
and was decoration. Only the mutant showed it.

---

# `verificar-edge.mjs` — el chequeo de tipos que ⊥ existía

| Archivo | Copiar a | Qué hace |
|---|---|---|
| `verificar-edge.mjs` | `tools/scripts/` | `deno check` sobre cada `supabase/functions/*/index.ts` |

`npm run verificar:edge` → `node tools/scripts/verificar-edge.mjs`.

## El bloqueo que ⊥ era un bloqueo

Las edge functions ⊥ entran en ningún `tsconfig`: corren en Deno, importan por URL
(`https://esm.sh/...`) y usan `Deno.env`. ∴ el código que corre con **`service_role`** —con más
permisos que ninguna otra parte del sistema— era lo único del repo sin ninguna verificación
estática.

En el piloto eso estaba anotado en la lista de trabados: *"falta instalar Deno"*. Ahí quedó, meses.
**`npx deno@2` lo baja y lo corre sin instalar nada.** Primera corrida: **32 errores en 3 de 6
funciones**.

> **"⊥ está la herramienta" y "⊥ se puede correr la herramienta" son cosas distintas, y solo la
> segunda es un bloqueo.** Antes de anotar algo como trabado, probá el camino que ⊥ requiere
> permisos de administrador. Un ítem en la lista de bloqueados ⊥ se vuelve a mirar: la lista existe
> justamente para ⊥ tener que mirarlo.

## Lo que encontró, y por qué ⊥ lo iba a encontrar nada más

- 🔴 **Un renombre a medias.** Una migración dropeó una columna y agregó la nueva. En la function,
  el `SELECT` se actualizó y **los dos usos ⊥**. La rama leía una columna inexistente ∴ siempre
  `undefined` ∴ solo podía devolver `400 MODEL_NOT_CONFIGURED`, **culpando al usuario** por algo que
  ya tenía configurado. Ningún test lo veía: las functions ⊥ tenían tests, y la rama ⊥ la llama
  ningún componente hoy.
- 🔴 **`.toLowerCase()` sobre `unknown`.** Campos de un `Record<string, unknown>` usados como texto
  sin coerción: si un registro trae algo que ⊥ es string, revienta el filtro entero.
- ⚠️ **Dos copias de la misma librería en el mismo grafo.** Un módulo compartido importaba
  `supabase-js@2.49.1` y las functions `@2` **sin fijar** ∴ sus `SupabaseClient` ⊥ son compatibles
  entre sí, y en producción se despliega lo que el CDN sirva ese día. Eso ⊥ lo ve `tsc`, ⊥ lo ve el
  linter, y ⊥ lo ve una revisión de código: se ve al type-checkear el grafo completo.

⚠️ **⊥ lo cablees al CI el primer día.** Va a estar en rojo, y un gate que nace rojo se aprende a
ignorar. Primero se triangea la lista; recién cuando está en cero se vuelve gate. 🔗 la historia del
job que corría solo en PRs, en `code-review-automatizado.md`.

## ⚠️ Dos trampas del propio script

- **`--no-lock`.** Sin eso Deno escribe un `deno.lock` en la raíz, y al cambiar un import el
  chequeo falla con un error **de lock** en vez del error de tipos — manda a buscar al lugar
  equivocado. El pinning va en las URLs de los imports, ⊥ en un archivo que aparece como efecto de
  correr el verificador.
- **Sacar los códigos ANSI antes de contar.** La primera versión reportó **"✖ 0 error(es)"** con el
  chequeo en rojo: la salida real empieza con `[0m[1mTS2345` ∴ el `^TS\d+` ⊥ matcheaba
  nunca. Fallaba bien por exit code y **mentía el número**. Misma familia que un regex con un byte
  invisible adentro: el chequeo "anda" y lo que informa es falso.
