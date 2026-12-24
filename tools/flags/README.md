# tools/flags — kill switch, and a changelog that ⊥ leak

| File | Copy to | What it is |
|---|---|---|
| `useFlags.ts` | `src/hooks/` | Reads flags **at runtime** ∴ turning one off needs ⊥ build |
| `verificar-changelog.mjs` | `tools/flags/` | Fails if the user-facing changelog says **why** something was broken |
| `../../supabase/migrations-draft/20260906_feature_flags.sql` | `supabase/migrations/` | The table. **Read it before applying** |

---

## 1. Flags — the point is the kill switch, ⊥ percentage rollout

Turning a broken feature off **without a build, without CI, without a revert** turns 3-5 minutes of
broken app into 10 seconds. That is the whole value. Percentage rollout is a different thing and
needs a different apparatus.

### 🔴 Why a `VITE_` var can ⊥ do this

Measured on the pilot (2026-09-06): a `VITE_*` value ends up **literally in the bundle** — grepping
the Supabase ref finds it inside `dist/assets/index-*.js`. ∴ flipping a `VITE_` flag requires
**build + deploy**, which is exactly what a kill switch exists to avoid.

> The original TODO item promised *"off without a build"* and warned about `VITE_` **in the next
> line**. As written it could ⊥ satisfy its own justification. The fix is ⊥ a better warning: it's
> a runtime source.

`VITE_` is for deciding at **build** time (what gets compiled). It is ⊥ a switch.

### 🔴 The flag table is PUBLIC, and that is a design constraint

Flags are read with the `anon` key on purpose: if the broken feature is on the **login screen**, a
flag only `authenticated` users can read is worth nothing. ∴ anyone with DevTools sees the whole
list and its state.

**A flag turns off something BROKEN. It ⊥ hide something SECRET.** What decides permissions is RLS.
A flag used to hide a security-relevant feature is a feature reachable with a hand-written `fetch`.

⚠️ ⊥ write policy on the table. A flag the app can write is ⊥ a kill switch — it's a bug waiting.
Flip it from the Supabase panel or with `service_role`.

### ⚠️ The default when the read fails decides whether this works the day you need it

If the read fails —Supabase down, no network, RLS misconfigured— and the hook returned `false`, the
app would **turn itself off at the worst possible moment**: exactly when something is already wrong.
The kill switch would have become a second failure mode.

∴ on doubt the feature stays **as it was** (`porDefecto`). Turning off is a person's explicit
decision, ⊥ a side effect of the network.

⚠️ And `postgrest-js` returns `{ data, error }` — it does **⊥ throw**. Without an explicit `if
(error) throw error`, a network failure arrives as `data: null` and reads as *"no flags"*, i.e.
everything off. Same shape as the `queryFn` trap in `estado-remoto-tanstack-query.md` §3.

---

## 2. User changelog — ⊥ generated from commits

Commit messages say things like *"fix: RLS on tasks allowed pointing at someone else's project"*.
Publishing that is **a vulnerability bulletin with dates**, conveniently ordered.

∴ it is written **by hand**, in product language: **what changed for the user, never why it was
broken before**.

⚠️ It is the only piece here with recurring human maintenance ∴ **coarse entries, ⊥ one per push**.
A stale changelog is worse than none.

### ⚠️ How the forbidden words were chosen — and which ones were thrown out

The first version of this idea banned `token` and `policy`. **That check turns itself off**: those
are legitimate product words —*"your session expired"*, *"privacy policy"*, *"invitation token"*—
∴ guaranteed false positives on text that is fine.

Measured against a changelog written in correct product language (7 lines using *token*, *política
de privacidad*, *panel de administración*, *mejoras de seguridad*): **green**. The same file with
*"we fixed an RLS that let you see other users' tasks"*: **red, on 3 counts**.

| Thrown out | Why |
|---|---|
| `token` | *"the invitation token expired too early"* is correct product copy |
| `policy` / `política` | *"privacy policy"* |
| `admin` | *"the admin panel now shows…"* |
| `seguridad` | *"security improvements"* is the standard phrase and **desirable**: says a fix happened without saying which |

Only terms with **⊥ plausible product reading** are in. If one starts producing false positives,
**take it out and write down why** — ⊥ add an exception. A check that shouts about correct text
gets disabled, and then it stops protecting against what matters.
🔗 `guarnold-hub/base-proyectos/docs/principles/chequeos-que-mienten.md`.

> **"Mejoras de seguridad" is a complete, valid entry.** That's the whole trick: it tells the user
> something was fixed without telling an attacker what.

### Mutants run

| Mutant | Result |
|---|---|
| Correct copy using *token*, *política*, *admin*, *seguridad* | ✅ green — the false positive that sank v1 |
| *"an RLS that let you see other users' tasks"* | 🔴 red ×3, naming term and line |
| File ⊥ on disk | 🔴 red — and says ⊥ to wire the gate until the project decides to have one |
| Empty changelog | 🔴 red: **0 lines reviewed ⊥ is a pass** |
