# tools/ — code to COPY into a repo, ⊥ to import from here

Everything under `tools/` is **ready-to-copy source**. There's no package, no build, no version: you
copy the files into the target repo and they become that repo's code.

That's deliberate. A shared library would need publishing, versioning and a release for every fix —
for a solo dev across ~20 repos, that cost buys nothing. The trade is real and worth naming:
**a fix here ⊥ reach the repos that already copied it.** 🔗 the version-skew check in
`guarnold-hub/base-proyectos/README.md` exists because of exactly that.

⚠️ **UI components are ⊥ here.** They come from the UI registry of the hub, which does track versions and
local changes: `guarnold-hub/base-proyectos/docs/guides/registro-de-ui.md`.

| Folder | What it gives you | Copy into |
|---|---|---|
| `analitica/` | Product metrics w/ the privacy rule **enforced by types** + the funnel-completeness test | `src/analitica/` |
| `edge/` | The test that keeps an edge function w/ `verify_jwt = false` from being callable by anyone | `tests/unit/scripts/` |
| `e2e/` | Playwright config (Mode B) + the interactive exploration harness (Mode A) | root + `tools/e2e/` |
| `errores/` | Error reporter that **redacts** JWTs, tokens and emails before sending + the classifier that turns a query error into the cause `estado-error` shows | `src/errores/` + `src/lib/` |
| `i18n/` | i18next init, `useDateLocale()`, and the 5 checks that catch locale drift | `src/i18n/` |
| `llm/` | Provider-agnostic LLM adapter (normalizes tool-call arguments and error kinds) | `supabase/functions/_shared/llm/` + its test to `tests/unit/llm/` |
| `hooks/` | Agent hooks. `dependencias-al-dia.cjs` warns before tests, types, lint or build when `node_modules` ⊥ matches `package-lock.json` (stale deps ∴ false failures; it warns, ⊥ blocks). Its tests: `guarnold-hub/tools/hook-dependencias.test.mjs`. `migration-review.cjs` fires when a migration `.sql` is written and demands the migration reviewer run over it. Lives in a **file**, ⊥ inline in `settings.json` — the inline version was `node -e` w/ a regex inside a JSON string, and the backslashes died between escaping layers ∴ SyntaxError on every run: a hook that crashes ⊥ warn, it fails silently and looks like there was nothing to review | `tools/hooks/` + `.claude/settings.json` |
| `paginacion/` | `traerTodo()` — fetch a whole set past PostgREST's 1000-row cap, and throw instead of returning an empty list on error | `src/lib/` + its test to `tests/unit/lib/` |
| `pwa/` | A service worker + **the two harnesses that run it**: a unit one (in most repos the SW is the only code nothing executes) and a Playwright project against the **build**, because E2E runs on the dev server where the SW never registers | `public/` + `tests/unit/` + `tests/pwa/` + root config |
| `precommit/` | The commit gate (gitleaks → lint-staged → verifiers → tsc → vitest), w/ the reporter that makes ESLint output readable inside a hook | `scripts/` + `.husky/pre-commit` + its test to `tests/unit/scripts/` |
| `react/` | `ErrorBoundary` + its test | `src/components/` |
| `stories/` | The app's workbench (Ladle): its global provider, the flow-board, the 4 states of every query as stories and a react-query mock that never touches the network. Needs items of the UI registry | `.ladle/` + `src/stories/` |
| `scripts/` | Standalone utilities: env verifier, docs verifier, secrets launcher, DB seeder | `tools/scripts/` + its test to `tests/unit/scripts/` |
| `seo/` | `verificar-seo.mjs` — the SEO/OG bugs visible **without network**: relative `og:image`, SVG image, missing `description`/`og:url`, leftover placeholders. With `<meta name="robots" content="noindex" />` (an app that ⊥ public) the missing tags are ⊥ an error, and it warns. This family fails silently (⊥ render, ⊥ throw, ⊥ break a test) and only shows in a search result or a chat preview. 🔗 `guarnold-hub/base-proyectos/docs/guides/seo-y-open-graph.md` | `tools/seo/` + `npm run verificar:seo` + its test to `tests/unit/scripts/` |
| `headers/` | Security headers as `public/_headers` — **additive**: coexists with the `netlify.toml` that 3 repos already have. Closes `auth-y-sesiones.md §4`: a scoped `connect-src` means an XSS ⊥ exfiltrate the session token. Verified on three levels, and the CSP test **almost verified nothing** — read the README. 🔗 `tools/headers/README.md` | `tools/headers/` + `public/_headers` + `npm run verificar:headers` |
| `backup/` | El dump, y **el ensayo que prueba que es un backup**. El primer ensayo encontró 6 problemas encadenados; el resumen: **el dump restaura sobre un proyecto Supabase nuevo y sobre nada más**, y el juego de archivos *se ve completo*. 🔗 `tools/backup/README.md` | `tools/backup/` + `.backups/` en `.gitignore` + `npm run backup:db` |
| `codeql/` | SAST con **análisis de flujo entre archivos** (taint tracking): lo único de la cadena que sigue un dato desde su fuente hasta un sink. ⊥ se pisa con `splinter` (lee la base) ni con Sonar (smells). En el PR a `main`, una alerta nueva `high` o `critical` frena el merge; ⊥ está instalado hasta que se lo vio encontrar el mutante. ⚠️ Gratis solo en repos públicos. 🔗 `tools/codeql/README.md` | `.github/workflows/codeql.yml` |
| `flags/` | **Kill switch** leído en runtime (⊥ un `VITE_`, que se hornea en el bundle ∴ apagarlo pide build) + el changelog de usuario que **⊥ cuenta por qué algo estaba mal**. 🔴 La tabla de flags es PÚBLICA por diseño: apaga lo roto, ⊥ esconde lo secreto. 🔗 `tools/flags/README.md` | `src/hooks/` + `tools/flags/` + la migración |
| `tour/` | Onboarding tour (Driver.js) w/ steps as data | `src/tour/` |

Each folder has its own `README.md` with the per-file detail and the traps. Read that one, ⊥ this.

## The shape they share

Four of these (`llm`, `analitica`, `errores`, and the provider side of `tour`) are the **same
pattern**, arrived at separately:

> **The vendor is an adapter, ⊥ a dependency.** Nothing vendor-shaped crosses the boundary, the app
> works with no provider configured, and if the provider throws, the exception ⊥ propagate.

The reason it keeps recurring: these are all **optional** subsystems bolted onto the critical path.
An LLM, a metric, an error report — none of them is why the user opened the app, and every one of
them can take the app down if wired directly.

## Adding a folder here

- It ! be copy-and-run: no repo-specific env vars, no imports back into this template.
- **Bring its tests.** The layer without its tests is the part that rots. Every folder here
  ships theirs — the count moves, the rule ⊥. Check it, ⊥ trust it:
  ```bash
  for d in tools/*/; do echo "$(find "$d" -name '*.test.*' | wc -l)  $d"; done   # ⊥ zeros
  ```
  And **prove the test fails** before trusting it. Real case: `scripts/verificar-docs.test.ts`
  shipped green with a test named after the exact bug it was meant to catch — reintroducing
  that bug ⊥ made it fail. The fixture ⊥ discriminated. A green test you never saw go red is
  a claim, ⊥ evidence.
- Add a row above — ⊥ indexed = ⊥ found.
- Grep for project and client names before committing (`docs/principles` / the ⊥-contaminate rule):
  a distilled file that still says `<nombre-de-cliente>` or `<prefijo>-` ⊥ generic.
