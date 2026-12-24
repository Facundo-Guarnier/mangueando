# tools/pwa — the service worker, and the harness that actually runs it

| File | Copy to | What it is |
|---|---|---|
| `sw.js` | `public/` | Minimal SW: precached shell **+ the chunks the shell asks for**, network-first navigation, stale-while-revalidate for same-origin GETs |
| `sw.test.ts` | `tests/unit/` | Loads `public/sw.js` and **executes its handlers** against a fake `caches` |
| `playwright.pwa.config.ts` | repo root | Separate Playwright project, against the **build** |
| `e2e/servidor.ts` | `tests/pwa/` | Starts `vite preview` — and lets a test **shut it down** |
| `e2e/puerto.ts` | `tests/pwa/` | Free-port helpers (the preview never reuses a foreign server on 4173) |
| `e2e/global-setup.ts` · `e2e/global-teardown.ts` | `tests/pwa/` | Build + preview up; preview down |
| `e2e/pwa.test.ts` | `tests/pwa/` | The 3 claims: registers · works w/o network · installable |
| `e2e/actualizacion.test.ts` | `tests/pwa/` | The 4th claim, and the only one that needs **two builds**: a new version is announced and ⊥ hijacks the open tab |
| `version-sw.ts` | repo root | Build plugin: writes the version **inside** `dist/sw.js` and to `dist/version.json`. Without it there is ⊥ update cycle at all |
| `useActualizacionPWA.ts` | `src/hooks/` | Detects the waiting worker; applies it **only when the user asks** |
| `AvisoActualizacion.tsx` (+ `.test.tsx` → `tests/unit/components/`) | `src/components/` | **Blocking** dialog: every new version is mandatory. Renders nothing until there is something to say. Needs the `alert-dialog` item of the UI registry |
| `versionApp.ts` (+ `.test.ts` → `tests/unit/lib/`) | `src/lib/` | Compares build versions and fetches `version.json`. **Fail-open**: unreadable → ⊥ block |
| `useVersionObsoletaNativa.ts` | `src/hooks/` | The APK has ⊥ SW: it compares its own version against `${VITE_SITE_URL}/version.json` |
| `plataforma.ts` | `src/lib/` | 📋 Molde. Web-only (`false`); with Capacitor, ask `Capacitor.isNativePlatform()` |

Keys the dialog uses: `actualizacion.{titulo,detalle,detalleApk,accion,accionApk}`. The APK link is
`VITE_URL_DESCARGA_APK` (set it in the APK workflow to `${{ github.server_url }}/${{ github.repository }}/releases/latest`),
falling back to `VITE_SITE_URL`. `tools/headers/_headers` serves `/version.json` with CORS and ⊥ cache:
the APK's WebView is another origin, and a failed fetch fails **open**.

Add `npm run test:pwa` → `playwright test --config playwright.pwa.config.ts`, exclude `tests/pwa/**`
in `vitest.config.ts` (it's Playwright, it explodes on collection), and gitignore
`tests/pwa/.servidor.pid`.

Register it from `main.tsx`, prod only:

```ts
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(reportarError)
}
```

## Why it needs a harness of its own

A service worker is, in most repos, **the only code nothing ever runs**: it ⊥ go through the
bundler (it's copied verbatim from `public/`), it's registered only in `PROD`, and the E2E suite
runs against the dev server ∴ ⊥ typecheck, ⊥ lint config, ⊥ test, ⊥ E2E. It ships on faith.

The harness is ~60 lines: build a fake `caches` + `self`, `new Function('self','caches','fetch',
codigo)(…)`, then call the handlers. Both bugs below were found the first time it ran.

## The two bugs it found (real, in the pilot)

**Caching whatever came back.** `cache.put(request, clone)` with no status check. The cache name
⊥ change between deploys and this strategy serves the cached copy **first**, revalidating behind ∴
one 404 during a deploy is served forever — until the user clears site data. Nobody reports "my app
is broken only on my machine" in a way you can act on.

⚠️ Same line, second bug: **`cache.put` throws on a `206`**. Any `<video>`/`<audio>` sends a
`Range` request, so it's an unhandled rejection per media request. Guard on
`response.ok && response.status === 200` and both go away.

**A frozen offline shell.** The navigation branch returned the network response and ⊥ wrote it
back. Since `CACHE_NAME` is a constant, the `/index.html` served without network stays the one from
the **first ever install**, asking for chunks of a build that no longer exists.

## Traps that ⊥ show up as errors

- **`cache.addAll()` is all-or-nothing.** One missing file in `CORE_ASSETS` and the *install* event
  rejects: the SW never activates, and there is ⊥ offline support at all — with ⊥ error in the app.
  Check every path in that list exists in `public/`.
- **The constant `CACHE_NAME` is a decision, ⊥ an oversight.** `activate` deletes every cache
  whose name ⊥ match ∴ with a constant name nothing is ever purged — which is what keeps the
  previous build's chunks reachable for a tab that is still running it. Read the trade before
  versioning it (↓ *The cache name stays constant, and that is a trade*).
- **Same-origin only.** The handler returns early for other origins on purpose: caching your API's
  responses puts the user's data on disk, readable by any later visitor to that browser profile.

## What this ⊥ prove

That the browser registers it · that a second load works with no network · that the manifest is
installable. Those need a real browser against the **build** (`vite preview`, ⊥ `dev` — the dev
server ⊥ register the SW). Decide that separately; this harness is the cheap half, ⊥ the whole
thing.

⚠️ Lighthouse ⊥ your fallback here: the `pwa` category was **removed** upstream (gone in 12.x). A
`lighthouserc.json` asking for it fails silently or is ignored — measure the version you actually
have before claiming installability is checked.

## 🔴 The unit harness is half. The other half needs a browser.

The harness above pins the **handlers**. It can ⊥ tell you whether the browser registers the SW,
whether a second load survives without network, or whether the manifest is installable — and those
are exactly the three things a repo *claims* by shipping a `manifest.webmanifest`.

⚠️ It can ⊥ live in your E2E suite: E2E runs against the **dev server**, and the registration is
behind `import.meta.env.PROD` ∴ **in E2E the service worker never registers**. That's correct (you
⊥ want a SW caching on top of HMR) — and it means the offline path is exercised by nothing.

∴ a second Playwright project, against `vite preview`. Measured on the pilot, its first run found
two bugs, both silent:

### Bug 1 — offline ⊥ work until the THIRD visit

The SW registers on `window load` ∴ the first load fetches `index.html` and its chunks **before**
the SW controls anything, and those requests are ⊥ cached. `install` cached `CORE_ASSETS`: 5 files,
none of them JS.

Without network after **one** visit: the shell came from cache, asked for
`/assets/index-<hash>.js`, ⊥ there → **blank screen**. Every PWA part present, outcome absent. From
the second (controlled) load onward the fetch path cached the chunks ∴ offline started working on
the **third** visit — which nobody would ever notice, and no signal reports.

Fix: `install` reads `index.html` and caches what it references. The names carry a build hash ∴
they can ⊥ live in a static list — the HTML is the only source that knows this build's names.

### Bug 2 — the cache filled up and still served nothing

With bug 1 fixed the cache held every boot chunk, and offline was **still blank**. `vite preview`
(and any CORS-aware server) answers assets with `Vary: Origin`. The SW's own `fetch` sends no
`Origin`; the HTML's `<script type="module" crossorigin>` does ∴ for the Cache API they are ⊥ the
same request, and `caches.match` returned `undefined`.

> The symptom sends you to the wrong place: the file **is** in the cache, under the right name, and
> the cache still ⊥ hand it over.

Fix: `caches.match(request, { ignoreVary: true })` — safe here because the handler already returned
early for other origins, so `Origin` is the only `Vary` in play.

## ⚠️ `context.setOffline()` is ⊥ a network cut when a service worker is involved

The first version of the offline test used `setOffline(true)`. Measured: a `fetch()` to a
**non-existent** path came back **200 with the server's `index.html`** — the request went out
through the SW and reached the server anyway.

With the network only half-cut, the test can ⊥ tell "booted from cache" from "the SW went and
fetched it". And that ambiguity was ⊥ theoretical: **with the server up, the mutant that breaks the
cache passed green.** The test protected nothing.

∴ the last test **shuts the preview down**. That's also why the server is started by
`tests/pwa/servidor.ts` and ⊥ by Playwright's `webServer`: Playwright ⊥ expose that process, so no
test can kill it. The PID goes to a file; the test reads it and waits for the port to really stop
answering (⊥ just `kill` — otherwise it's a race the cache sometimes wins).

Consequences to keep: the suite is **serial**, the offline test is **last**, and `retries: 0` (a
retry would run with the server already down).

## Two things the browser told us that we would have gotten wrong

- **`navigator.serviceWorker.ready` ⊥ mean "activated".** It resolves as soon as there IS an active
  worker for the scope; its state can still be `activating` — it was, because `activate` cleans old
  caches and its `waitUntil` is still running. Poll the **state**, ⊥ await the promise.
- **Ask Chrome about the manifest, ⊥ re-implement the spec.** `Page.getAppManifest` over CDP
  returns Chrome's own parse and errors. Re-checking the spec by hand in the test is how you copy
  the bug into the verifier.

## And one measurement that only a real browser gives you

`PerformanceResourceTiming.transferSize === 0` with `decodedBodySize > 0` = body delivered **with
zero bytes over the wire**. That's the difference between "it rendered" and "it rendered FROM
CACHE", and it's worth asserting even with the server down.

## 🔴 The update cycle: two bugs that hid each other

Measured on the pilot, 2026-09-05, with `e2e/actualizacion.test.ts` — a test that ⊥ existed
because the other three verify **one** build and this is the only claim that needs **two**.

### Bug 1 — the browser never learned there was a new version

A brand-new build (every chunk hash different) plus an explicit `registration.update()`:
**0 updates detected in 30 s.**

The browser decides an update exists by **byte-comparing `sw.js`** against the one it stored. It
⊥ look at the bundle, the chunk hashes or the HTML. And `sw.js` is copied **verbatim** from
`public/` ∴ it is byte-identical in every build — `define` ⊥ reach it, it ⊥ go through the bundler,
nothing gives it a version.

∴ `updatefound` → `waiting` → `activated` **never started**. An app could deploy fifty times and no
open client would ever hear about it.

Fix: `version-sw.ts` writes the build version into `dist/sw.js`, and **fails the build** if it ⊥
find the marker. A plugin that silently skips leaves the whole update apparatus installed and dead
— green to any review by reading. 🔗 `guarnold-hub/base-proyectos/docs/principles/chequeos-que-mienten.md`.

### Bug 2 — and the first one was HIDING it

`install` called `self.skipWaiting()` unconditionally. That, plus `clients.claim()` in `activate`,
means the new worker activates on its own and takes over **the tab the user has open right now** —
a tab still running the previous build's JS. Its first deferred `import()` asks for a chunk whose
hash ⊥ exist on the server any more → **blank screen mid-task**, unsaved work gone.

⚠️ **It had never fired**, because its precondition —an update being detected— never happened.

> Fixing detection alone would have **switched the ambush on**. The two fixes ship together or
> neither does.

That's the interesting shape here: ⊥ two independent bugs, but one **latent** bug held shut by
another. Reading the code finds `skipWaiting()` and concludes the tab gets hijacked — which is
wrong today and right tomorrow. Only running it tells you which.

### What replaced it

- `install` ⊥ calls `skipWaiting()`. The new worker parks in `waiting`.
- A `message` handler: `SKIP_WAITING` (apply) and `VERSION` (answer which build you are).
- `useActualizacionPWA` detects and exposes `{ hayActualizacion, aplicar }`.
- The toast has **⊥ auto-reload and ⊥ auto-dismiss**. Reloading on its own is precisely the bug;
  the user choosing when to cut **is** the feature.

⚠️ First install is unaffected: with no previous worker there is no waiting phase, the SW goes
straight to `activate` and `clients.claim()` still takes the initial load. The first test in
`e2e/pwa.test.ts` is what says so.

### The two traps of this pattern

1. **The reload loop.** `controllerchange` also fires the first time any worker takes control
   (`clients.claim()` on a brand-new install). Reloading on the bare event reloads every user's
   first visit. The guard is *did THIS tab ask for it*, ⊥ *did the event fire*.
2. **The notice that never comes back.** If the worker finished installing while the app was
   closed, there is no `updatefound` left to hear: it is already in `waiting` at mount. Read
   `registration.waiting` on startup **as well as** subscribing to the event.

### Mutants run (a green one proves nothing)

| Mutant | What it must say |
|---|---|
| `skipWaiting()` back in `install` | e2e red with `Received: "se-activo-solo"`; unit red in 6 ms |
| marker removed from `sw.js` | the **build** dies, quoting why |
| the original code (no version) | e2e red with `Received: "no-detectada"` |

⚠️ The e2e failure message is a **state**, ⊥ a boolean, on purpose. The first version used two
separate `poll`s and the `skipWaiting` mutant died on *"never reached `waiting`"* — true, and
useless at 3 a.m. One poll returning `no-detectada` / `se-activo-solo` / `esperando` names the
cause in the `Received:` line.

### ⚠️ The cache name stays constant, and that is a trade

`caches.match` searches **every** cache and `activate` deletes nothing ∴ a chunk the old tab
already downloaded **survives a deploy**. That is the net under a deferred `import()` from the
previous build. The cost is a cache that grows without a ceiling — one asset set per build the
user actually loaded, and `VERSIONADO.md` makes a version per release to `main`. Versioning `CACHE_NAME` would
bound it and would take the previous build's chunks away from **other** open tabs. Different
decision, own test; ⊥ taken in passing.
