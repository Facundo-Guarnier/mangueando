# ENTORNO — what the machine needs before you can work

Setup for a **dev machine**. Web-panel switches nobody can automate → `SETUP.md`.

Run this first, always:

```powershell
.\tools\scripts\verificar-entorno.ps1              # base: compile + commit
.\tools\scripts\verificar-entorno.ps1 -Perfil movil # + Android/JDK (Capacitor repos)
.\tools\scripts\verificar-entorno.ps1 -Json        # for an agent to parse

# ⊥ just "is there an email?" — "is it THE email?"
.\tools\scripts\verificar-entorno.ps1 -MailEsperado "you@example.com"
```

Works in PowerShell 7 (`pwsh`) and in Windows PowerShell 5.1. If 5.1 says scripts are disabled:
`powershell -ExecutionPolicy Bypass -File tools/scripts/verificar-entorno.ps1`. The file is saved as UTF-8 **with BOM**:
without it, 5.1 reads it as ANSI and fails with a parser error.

Exit 0 = every mandatory item present. Exit 1 = something's missing, and it prints what + how + **why**.

> The script is the source of truth, ⊥ this file. This file explains the traps; the script decides.
> New requirement → add a row to `$Requisitos`, ⊥ write a new paragraph here.

## Why a script and ⊥ a checklist

A checklist is read by a human, once, and rots silently. This is **declarative**: it states what must
exist and how to check it, so **an agent can run it and report what's missing** — impossible with prose.
Same file serves both readers.

## Mandatory (base profile)

| What | Install | Missing → |
|---|---|---|
| **Node.js ≥ 22** | `winget install OpenJS.NodeJS.LTS` | `engines.node >=22`. With 18 CI passes and local fails (or the reverse), silently. |
| **npm** | comes w/ Node | ⊥ mix w/ bun/yarn — two lockfiles = irreproducible build. |
| **git** | `winget install Git.Git` | — |
| **gitleaks** | `winget install gitleaks` | ⚠️ **the only thing stopping a secret from reaching a commit.** |
| `init.defaultBranch main` | `git config --global init.defaultBranch main` | every new repo is born on `master`. |
| `user.email` | `git config --global user.email "..."` | commits ⊥ attributed on GitHub. **Pass `-MailEsperado` — see below.** |

### ⚠️ `user.email`: presence ⊥ correctness

Bare, the check only asks **whether an email is set**. It passes just as happily with the wrong one.

Real case: a global `.gitconfig` held an old university address. **1480 commits across 22 repos** went
out under it, and this very check reported `OK` every time it ran. Nothing looked broken — the commits
simply ⊥ attributed to the account, and the contribution graph stayed empty.

∴ `-MailEsperado "you@example.com"` turns it into an equality check. Without it you're verifying that
git is configured, ⊥ that it's configured **right**.

> 🔗 If it already happened: **⊥ rewrite history.** GitHub attributes by email — adding the old address
> as a secondary verified email on the account re-attributes every past commit, retroactively and with
> zero risk. Rewriting means force-pushing every repo for the same outcome.

**Fix the config first, then the commits that ⊥ left the machine yet.** Once pushed, the cheap window
is closed.

## Optional (each unlocks something concrete)

| What | Unlocks |
|---|---|
| **Supabase CLI** | migrations + the local DB the RLS/E2E tests need. |
| **`supa`** (the local DB, Docker on the server) | `supa start`: the local Supabase DB the RLS/E2E tests need. Docker is ⊥ installed on the PC; the stack runs in the server's Docker and its ports arrive at `127.0.0.1`. Details: `guarnold-hub/docs/docker-en-el-server.md`. Without access to that server: ⊥ RLS tests, ⊥ full E2E (agents never use a local Docker or `supabase start`). |
| **Infisical CLI** | secrets stop living in `.env`: `infisical run -- npm run dev`. |
| **GitHub CLI (`gh`)** | PRs, CI checks and Quality Gate status from the terminal. Needs `gh auth login` once. |
| **JDK 21 + ANDROID_HOME** | Android build (mandatory in `-Perfil movil`). |

## Trap #1: "installed it, still `command not found`"

**A newly installed tool is invisible to already-open terminals** — a process inherits its PATH at
start and never re-reads it. The install worked; the shell is stale. Which PATH it landed on (user
or machine) makes ⊥ difference: neither reaches a running shell.

Hit **three times in one session** (gitleaks, Infisical CLI, GitHub CLI) ∴ ⊥ an edge case:
**assume it every time you install something.**

Fix: **close the terminal and open a new one.** To avoid closing, reload PATH in that window:

```powershell
$env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")
```

⚠️ **VS Code integrated terminal**: a new tab may ⊥ be enough — it inherits from the VS Code process.
Restart VS Code itself.

⚠️ Corollary for `verificar-entorno.ps1`: run it in a **fresh** shell. A stale PATH makes it report
`FALTA` for something that is installed — a false negative that sends you to reinstall for nothing.

## Traps this cost us

- **gitleaks missing ⊥ block the commit.** The hook warns and lets it through — by design, so a
  missing tool ⊥ stop all work. But that means **the check silently ⊥ exist** until you run the
  verifier. It already happened once: a `git add -A` put a client DB dump into a commit.
  → Related: `guarnold-hub/.claude/memory/feedback_staging.md` (del hub; ⊥ `git add -A` blindly).

- **`adb` working ⊥ mean `ANDROID_HOME` is set.** They're independent: `platform-tools` can be on
  PATH with the variable unset. Gradle and Capacitor read the **variable**, so the build fails while
  `adb devices` answers fine. The script checks the variable, ⊥ the command.

- **JDK: the major version matters.** Gradle wants 21. Another major fails with unclear errors.
  Checked via `JAVA_HOME` because `java -version` writes to **stderr** and is easy to misparse.

- **Node: installed ⊥ enough, the major matters.** Hence `VIEJO` is its own state — telling someone
  to install what they already have is the wrong advice.

## 🧟 Windows: a dead parent ⊥ take its children with it

On Linux, closing a terminal sends `SIGHUP` to the process group and the whole cascade dies.
**Windows has no such concept.** If a parent exits without wrapping its children in a Job Object
with `KILL_ON_JOB_CLOSE`, the children are simply **reparented and keep running**. Nobody tells
them anything.

And the tree is long: `bash` → `bash` → `npm` → **`cmd.exe`** → `node`. Even if the editor tried to
clean up, it would only reach the first hop — the `cmd.exe` that npm creates on Windows to run a
script breaks any signal propagation there might have been.

### The multiplier: a dev server that ⊥ fail on a busy port

Vite's default is to see the port taken and **start on the next one**, silently. Each attempt
believes it's the first ∴ they pile up.

```ts
// vite.config.ts
server: { port: 8080, strictPort: true },
```

Measured on the pilot machine (2026-08-28): **6 `vite preview` alive on ports 4174-4179**,
consecutive, ~1.1 GB across the tree, serving nobody. All launched without the flag. With
`strictPort` the second attempt dies instantly with `Port 8080 is already in use` — the silent bug
becomes a visible error.

> ⚠️ **The expensive part ⊥ is the RAM.** If `playwright.config.ts` points at that same port with
> `reuseExistingServer`, a stale dev server **is the app your E2E suite measures** — possibly from
> another branch, or another repo entirely. Survey the pilot's container: **4 repos on port 8080,
> 3 on 3000.** The false green ⊥ announce itself.

### For anything an agent spawns: ⊥ `npx`, spawn the binary

```js
// ⊥: npx → cmd.exe → node. The PID you record is the wrapper, ⊥ the server.
spawn('npx', ['vite', 'preview'])
// ✓: one process, and the PID you save is the one `kill` has to reach.
spawn(process.execPath, [join('node_modules', 'vite', 'bin', 'vite.js'), 'preview'])
```

⚠️ **A cleanup rule by AGE is ⊥ safe on Windows.** "Kill every `node` older than 12 h" also kills
MCP servers, editor extensions and agent sessions — all of them `node`, all of them legitimately
long-lived. Match on **what the process is** (its command line) and, if you want, on its parent
being dead. Age alone ⊥ distinguish a zombie from the tool you're using to look for it.

## Second machine

Two dev machines (desktop + notebook) → **⊥ assume the drive letter.** Anything resolving
`D:\Repositorios_GitHub\...` must degrade gracefully: find it, or keep working without it.
Every repo's `AGENTS.md` stands alone by design.

Secrets are the real problem here — a `.env` living on one machine only. That's what Infisical solves.
