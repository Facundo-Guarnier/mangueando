# tools/scripts — standalone utilities

Loose scripts w/ no runtime of their own. Test harnesses → `tools/testing/`, browser harness →
`tools/e2e/`, MCP wrapper → `tools/mcp/`.

| Script | What it does |
|---|---|
| `verificar-entorno.ps1` | Checks the machine has what's needed to work. Declarative (`$Requisitos` table). `-Perfil base\|movil\|todo`, `-Json` for agents, **`-MailEsperado` to check `user.email` equals a value and ⊥ merely exists**. Exit 1 = something mandatory missing, old, or set to the wrong value. Doc: [`ENTORNO.md`](../../ENTORNO.md). |
| `run-with-secrets.mjs` | Runs a command with secrets injected: Infisical → `.env` → loud error. Wired from `package.json` and `.vscode/launch.json`. Doc: `gestion-de-secretos.md` (`guarnold-hub/base-proyectos/docs/guides/gestion-de-secretos.md`). |
| `seed-db.mjs` | Loads `supabase/seed/test-seed.sql` into the local stack. Gets the URL from `status -o env` (via `stack-local.mjs`), ⊥ the container name (that depends on `project_id`). Works on Windows and CI. Doc: `testing-strategy.md` (`guarnold-hub/base-proyectos/docs/guides/testing-strategy.md`). |
| `stack-local.mjs` | Picks which Supabase CLI talks to the local stack and exposes its helpers (`entornoSupabase`, `ejecutarCli`, `psql` args). Order: in CI (`CI` set) → `supabase`; `SUPABASE_CLI=supabase\|supa` forces one; else `supa` if it's in the PATH; else `supabase`. With `supa` the local ports are tunnels, so everything connects to `127.0.0.1` with the `DB_URL` from `status -o env` — ⊥ `docker exec`. `node tools/scripts/stack-local.mjs <args>` runs the chosen CLI (used by `db:reset`). When `psql` is ⊥ in the PC's PATH, `ejecutarPsql` / `ejecutarArchivoSql` run it INSIDE the db container (`supabase_db_<project_id>`, `project_id` from `supabase/config.toml`) with `ssh <host> docker exec -i`; the host comes from `STACK_SSH`, `SUPA_HOST` or the alias `supa` cached in `supa-host.txt` (never hardcoded; `anfitrionDocker`, `comandoDocker`). `volcarLocal` returns `db dump --local` as text (used by `backup-db.mjs`: with `supa`, `-f` would leave the file on the server). Also copy `stack-local.d.mts`; its test goes to `tests/unit/scripts/` (fix the import to `../../../tools/scripts/`). |
| `verificar-docs.mjs` | Checks the docs ⊥ lie: broken relative links, guides missing from their index, index rows pointing at deleted files, and **folders missing from `tools/README.md`** (both directions). `--json` for agents. Exit 1 = something broken. **Goes in CI, ⊥ pre-commit** — a broken link costs nothing to fix later, unlike a secret. |
| `verificar-bundle.mjs` | Falla si el **arranque** engorda o si vuelve una librería pesada al primer chunk. Corre después de `npm run build`. |
| `alcance-lint.test.ts` | Keeps the lint scope **positive**: fails naming any folder with code that's neither in the `lint` script nor in the config's `ignores`. Copy to `tests/unit/scripts/`. |
| `verificar-docs.test.ts` | Black-box tests for `verificar-docs.mjs`. Runs from here with `npm test`; an older repo copies it to `tests/unit/scripts/` (it finds the root by looking for `package.json`). **Keep it** — it's the guard's guard: the verifier is what keeps every other doc honest, and a silently broken verifier reports green forever. |

## `verificar-bundle.mjs` — measure the boot set, ⊥ the entry file

What the user pays before seeing anything is **the list of scripts `index.html` references** (the
entry plus its `modulepreload`), ⊥ the size of one file. The distinction is the whole point: a new
static `import` in an always-mounted component ⊥ make the entry file bigger — it **adds another
chunk to boot**. In the pilot that's exactly how a 334 KB syntax highlighter ended up loading on
the **login screen** while every route-level `lazy()` was correctly in place.

So the script checks three things:

1. Total KB of the boot set against a ceiling **written next to the measured number**.
2. That specific heavy libraries (`hljs`, `driver-popover`, `JSZip`) are ⊥ in it — this says *why*
   it grew, which a byte count can ⊥.
3. ⚠️ That `dist/` is **⊥ older than the source**. Found the hard way: testing the script against a
   change that failed to compile, the build died, `dist/` stayed, and the check went green over
   **yesterday's build**. A stale artifact turns any build-output check into decoration.

Wire it as `npm run build && node tools/scripts/verificar-bundle.mjs` in the job of the
PR to `main` (a push to `dev` runs nothing in Actions) and run it locally before opening that PR: a push that
breaks the production build reaches nobody until then. `tsc` ⊥ cover that: it ⊥ see a
vite plugin blowing up, a bad alias, or a missing asset.

## `npm run lint` — say which folders, ⊥ "everything except"

`eslint .` is a **negative** scope: everything but the `ignores` ∴ a new folder joins the scope on
its own, with nobody deciding, and a dead folder keeps getting linted out of inertia. Naming the
folders flips it: adding one is a decision.

The catch, and it's the worse failure of the two: with a positive scope a new folder falls **out**
of linting silently. Nothing errors — that code simply stops being reviewed, forever. `alcance-lint.test.ts`
is what charges that price back.

⚠️ **Measure before switching.** Run `eslint . -f json` and the positive scope, and diff the file
lists. In the pilot they were identical (245 files) ∴ the change moved *who decides*, ⊥ *what gets
checked*. If they differ, that difference is what you'd be dropping without having decided to.

```json
"lint": "eslint src tests e2e tools scripts public .ladle supabase/functions \"*.ts\" \"*.js\""
```

⚠️ ⊥ forget the root config files (`vite.config.ts`, `eslint.config.js`…).
Naming only folders drops them, and they're the files where a mistake breaks the build for everyone.

## Adding a script here

- It must be runnable **on its own**, w/o repo-specific env vars.
- Add a row above — ⊥ indexed = ⊥ found.
- **Bring its test**, and prove it fails first. These scripts gate CI ∴ one that breaks quietly
  ⊥ report a problem — it reports success. 🔗 the mutation runs in `verificar-docs.test.ts`.
- Something checked by hand twice → it belongs in `verificar-entorno.ps1` as a row in `$Requisitos`,
  ⊥ as a new script.

## Removed on purpose

`create-migration-name.js` (gone 2026-08-25). It built the migration filename **before** applying it,
so the timestamp was the clock of the *naming* step. Measured gap between naming and applying: up to
**3 hours** — the filename claimed an order the DB ⊥ have.

The flow now writes `supabase/migrations-draft/<desc>.sql` and lets the **server** assign the version
(`MIGRATIONS.md`). ⊥ resurrect it: a script that hands you a timestamp is an invitation to type one.

---

## `verificar-deps.mjs` — `npm audit` partido runtime vs desarrollo

```bash
npm run verificar:deps        # umbral por DEPS_UMBRAL, default `high`
```

**15 alertas `high` que nadie mira son cero alertas.** Y el motivo es concreto: la mayoría están en
`devDependencies` —Vite, esbuild, Playwright, Lighthouse— y **ese código ⊥ viaja al navegador**. Un
ReDoS en un plugin de build es una molestia; el mismo en una lib que parsea input del usuario es un
incidente. `npm audit` ⊥ hace esa distinción por defecto, **y por eso su salida es ruido**.

⊥ es una herramienta nueva: es **un umbral que distingue**, para que el verde vuelva a significar
algo. Corre `--omit=dev` y el total; la diferencia es dev. **Falla solo por runtime.**

📏 Medido en el piloto (2026-09-06): de 33 alertas, **25 eran solo de dev** y **8 de runtime** —
todas con fix. `npm audit` a secas las mostraba juntas.

### 🔴 Lo que hace que este chequeo ⊥ mienta

`npm audit` **sale 1 tanto cuando encuentra vulnerabilidades como cuando se cae la red** ∴ su exit
code ⊥ puede distinguirlas. La presencia de `metadata.vulnerabilities` es la única señal honesta, y
el script se niega a devolver un reporte que ⊥ recibió de verdad.

| Situación | Exit |
|---|---|
| Todo bien, o solo dev | `0` |
| Hay runtime >= umbral | `1` |
| **⊥ pude preguntarle al registry** | **`75`** |
| Proyecto roto (`ENOLOCK`) | `1`, y lo dice — ⊥ te manda a mirar el wifi |

⚠️ **⊥ va al pre-commit**: pide red. Un gate que falla estando sin conexión se saltea con
`--no-verify`, y un gate que se saltea ⊥ es un gate. Va en CI, donde la red es un dado.

⚠️ Umbral `high` por default, y la elección tiene motivo: con `critical` los 8 `high` de runtime
pasarían —un gate que ⊥ se dispara nunca—; con `moderate` entran transitivas sin fix, y **un gate
que ⊥ podés apagar arreglando algo se apaga con `--no-verify`**. Si movés el umbral, **anotá por
qué**: un umbral movido sin explicación es un chequeo apagado con otro nombre.

## `verificar-lockfile.mjs` — supply chain, sin red

```bash
npm run verificar:lockfile
```

Falla si el lockfile ⊥ está al día con los `package.json` del repo, o si una dependencia bloqueada falta o
⊥ cumple el rango que pide quien la usa. Cada `override` se aplica solo en la rama donde vale, y los
workspaces se comparan con su propio `package.json`. Los rangos se resuelven sin `semver` (⊥ está
garantizado) y un repo entero tarda menos de 2 s; `npm ls --package-lock-only --all` tarda entre 13 y 60 s y da rojo en
repos que instalan bien. Con `legacy-peer-deps=true` en `.npmrc` los peers ⊥ se miran. Su test:
`verificar-lockfile.test.ts`.

**⊥ es lo mismo que `npm ci`: es más estricto.** Da rojo con lockfiles que `npm ci` instala: un rango editado en
`package.json` que lo bloqueado todavía cumple (el próximo `npm install` reescribiría el lockfile), una versión
fuera de rango en un binario opcional de otro sistema operativo, un origen que ⊥ es npm. Se arregla con
`npm install`; un `override` nuevo en un repo con workspaces pide borrar el lockfile y generarlo de nuevo.
Al revés, un peer fuera de rango en un paquete indirecto se **lista** sin fallar, porque npm casi siempre avisa e
instala: si `npm ci` falla y esto da verde, mirar primero esa lista. El detalle está en la cabecera del script.

Falla también si un `resolved` ⊥ apunta a `registry.npmjs.org` (**dependency confusion**) o si falta
`integrity` (⊥ hay forma de saber si el tarball es el mismo mañana). Rechaza `lockfileVersion 1` en
vez de escanearlo a medias, y saltea entradas `link: true` de workspace (⊥ hay tarball que
verificar).

Y **lista sin fallar** los paquetes con `hasInstallScript`. Deliberado: un rojo permanente se
silencia. El hallazgo ⊥ es *"hay 7"*, es **"ahora hay 8"**.

> ⚠️ Verifica **origen e inmutabilidad**, ⊥ que el código sea bueno. Un paquete puede venir del
> registry oficial, con el hash intacto, y ser malicioso desde el día 1.

📏 Medido en el piloto: 1369 paquetes, todos de `registry.npmjs.org` y con `integrity`; 7 con
install script (`esbuild` ×3, `@swc/core`, `msw`, `fsevents` ×2). Y **`npm ci --ignore-scripts` ⊥
rompe ni el build ni los 236 tests** — eso resolvió una discrepancia entre dos revisiones que ⊥ se
podía cerrar discutiendo.

### Mutantes corridos

Lockfile inexistente · JSON truncado · `lockfileVersion 1` · `packages` con solo la raíz (**"0
problemas sobre 0 revisados ⊥ es un ✓"**) · `react` apuntado a otro registry · `integrity` borrado ·
un 8º install script (listado 7→8, **exit 0**: la asimetría se sostiene) · registry en `127.0.0.1:9`
(**exit 75**, con el ECONNREFUSED real y sin ✓) · umbral inválido · proyecto sin lockfile.

🔴 **Dos bugs que los mutantes encontraron en el propio checker**, y el segundo es el caso de
manual: al sacar el `shell: true` (DEP0190, concatenación sin escapar en un chequeo de supply
chain), `spawnSync` con un `.cmd` daba **EINVAL** — el script moría **antes** de contactar al
registry, y "desapareció el warning" se leía como arreglo. Lo único que evitó un ✓ limpio sobre
**cero paquetes auditados** fue el chequeo de `metadata`. 🔗 `guarnold-hub/base-proyectos/docs/principles/chequeos-que-mienten.md`.
