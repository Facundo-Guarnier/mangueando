# tools/e2e — Playwright templates (both modes)

Playwright serves TWO jobs (testing-strategy.md §4). Files for both live here.

**Mode A — interactive exploration harness** (agent | human drives a real Chromium step by step to DISCOVER bugs). ⊥ a declarative suite, ⊥ CI.
- `live-browser.mjs` — headed persistent Chromium, stays open (session survives via `userDataDir` + CDP).
- `live-step.mjs` — runs one step (stdin) against that open browser; captures console/`pageerror` + final URL.

**Mode B — declarative regression suite** (committed specs, runs in CI).
- `playwright.config.ts` — copy to the PROJECT ROOT; picks up `e2e/*.spec.ts` (⊥ the `.mjs`).
- `limpieza.ts` — deletes the rows the suite created. Call it from `globalSetup` **and**
  `globalTeardown`. See below: ⊥ optional.

**To use in a project:** copy the files into the project's `e2e/` (+ `playwright.config.ts` at root), add `@playwright/test` (devDependency) + `npx playwright install chromium`, and add `e2e/.live/` + `e2e/.auth/` to `.gitignore` (they hold the browser profile / storage-state w/ the Supabase session token — never commit).

Full recipe, credentials, harness-vs-MCP, recipes & the T1–T11 trap table → `guarnold-hub/base-proyectos/docs/guides/browser-exploration-harness.md`.
Test pyramid, integration tests & how exploration graduates to committed specs → `guarnold-hub/base-proyectos/docs/guides/testing-strategy.md`. Integration-test glue & CI → `tools/testing/`.

## `limpieza.ts` — a suite that ⊥ clean up breaks something else, later

The specs create rows with a unique prefix (`E2E …`) and, without this, ⊥ delete them. Every run
adds one more to the same seeded user.

What that cost on the pilot, and it's the reason this file exists: three days after the first run,
the seeded column had **13 projects** and the kanban renders **10 per column** behind a "show more"
button ∴ the freshly created project was **⊥ visible**, and the test asserting on it went red. ⊥ a
bug in the app, ⊥ a bug in the test: accumulated garbage.

That's the expensive failure shape of tests that ⊥ clean up: **they ⊥ fail when they break, they
fail much later**, and the red points at the feature instead of at the previous run. The symmetric
one is worse: a test asserting "there's at least one" passes forever **thanks to** the leftovers,
long after the feature stopped working.

⚠️ **Call it from `globalSetup`, ⊥ only from `globalTeardown`.** A run that crashes never reaches
teardown, and the garbage stays. Cleaning at the start is the only thing that makes the suite
repeatable. Prove it by running the suite **twice in a row** — that's the check that fails today
in most suites.

It uses the **service-role** key from `supabase status` (the ephemeral local instance): the cleanup
has to see everything left behind, including rows of another seeded user.

## `a11y.test.ts`

Accessibility check with `axe` over **assembled pages** — the third a11y layer:
`eslint-plugin-jsx-a11y` reads static JSX, Ladle's a11y addon checks isolated components, this one
catches what only exists once components live together (real contrast, focus order, landmarks,
duplicate ids).

Deps: `npm i -D @axe-core/playwright`

⚠️ Filtered to `serious` + `critical` on purpose — `moderate`/`minor` carry third-party noise, and a
suite that always fails gets ignored. **Verify it isn't a false green** before trusting it: see the
probe in the file header.

## ⚠️ El puerto: una sola fuente, y el default se COMMITEA

| Archivo | Copiar a | Qué hace |
|---|---|---|
| `puerto-dev.ts` | ya está en la raíz del repo | El puerto del dev server, en un solo lugar |

Lo leen `vite.config.ts` (que levanta el server) y `playwright.config.ts` (que lo espera y le
apunta el `baseURL`). Tenerlo dos veces es la forma de que un día digan cosas distintas: el dev
arranca en un puerto, la suite espera en otro, y el error es **un timeout esperando un server que
sí está arriba** — de los que mandan a buscar al lugar equivocado.

Medido en el piloto: el puerto se hizo configurable en `vite.config.ts` y quedó escrito a mano en
`playwright.config.ts`. El bug ⊥ existió más de un commit porque se buscó; pero la forma es la de
siempre.

⚠️ **`loadEnv` de vite, ⊥ `process.env`.** Playwright ⊥ lee los `.env` solo. Con `process.env` el
helper compila igual y devuelve **siempre el default** — el mismo bug con otra cara.

⚠️ **El default vive en el repo, ⊥ solo en el `.env`.** El `.env` está gitignoreado ∴ un clon nuevo
—o la segunda máquina— se queda sin asignación y vuelve al default de la herramienta, que es la
colisión que esto viene a evitar. El `.env` sirve para **pisarlo**, ⊥ para guardarlo.

### Cómo verificar que ⊥ es un falso verde

Que la suite pase con y sin override **⊥ prueba nada**: pasaría igual si el override ⊥ tuviera
efecto y todo corriera en el puerto de siempre. **Verificá el PUERTO, ⊥ el resultado de los tests**
— que el dev server arranque en el puerto nuevo y que el helper devuelva ese mismo.
