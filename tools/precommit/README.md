# tools/precommit — the commit gate

The orchestrator stays in this folder: the hook calls it from here, ⊥ from `scripts/`.
`.husky/pre-commit` is a single line:

```sh
node tools/precommit/run-lint-staged.mjs
```

| File | What it is | Where it goes in a new repo |
|---|---|---|
| `run-lint-staged.mjs` | The orchestrator. Stops at the first failure | Stays in `tools/precommit/` (the hook runs it there) |
| `lint-staged-reporter.mjs` | Collapses ESLint output into one line per issue — the raw output is unreadable inside a hook | `scripts/` |
| `lint-staged-reporter.d.mts` | Types for the reporter (it's `.mjs`, consumed from TS tests) | `scripts/` |
| `lintStagedReporter.test.ts` | Its test. Imports `../../../scripts/lint-staged-reporter.mjs`, which only resolves from `tests/unit/scripts/` | `tests/unit/scripts/` (copy it; ⊥ run it in place) |

## The order is the design, ⊥ a preference

```
0. gitleaks     secrets in staged content
1. lint-staged  Prettier + ESLint --fix (MODIFIES files)
2. verifiers    cheap, no network: headers, UI registry copies (`verificar:registro`); lockfile, SEO
                and changelog only when the commit touches them
3. tsc --noEmit full project, sees the fixes from 1
4. vitest       unit + integration
```

**Why gitleaks is 0 and ⊥ last.** It's the only failure here that is **irreversible once pushed**.
Everything else you fix in the next commit; a leaked credential you rotate, and you ⊥ know who
read it first. Rejecting in 1 s also beats spending 30 s on `tsc` + tests to reject the same
commit anyway.

**Why `tsc` runs AFTER lint-staged.** Stage 1 rewrites files (`--fix`). Type-checking before it
checks a version that ⊥ is the one being committed.

**Why the whole project and ⊥ only staged files.** A staged file can break a type in a file you
⊥ touched. Per-file type-checking is the classic way a broken `main` gets committed by a green hook.

## The rule that makes it a gate

If `gitleaks` is ⊥ installed, the hook **fails**. It ⊥ warn and continue:

🔗 This is one instance of a broader rule, w/ the 5 measured cases:
`guarnold-hub/base-proyectos/docs/principles/chequeos-que-mienten.md` (`guarnold-hub/base-proyectos/docs/principles/chequeos-que-mienten.md`).

> **Missing tool ≠ clean repo.** A check that silently skips when its tool is absent reports
> success for having verified nothing — and it does it on the machine where nobody notices,
> which is every new dev's first commit.

Same reason there's ⊥ `--no-verify` shortcut documented anywhere: a gate you can wave through
w/o a decision is ⊥ a gate.

### 🔴 And a stage can be dead w/o failing: check `.prettierignore` against `lint-staged`

Found in the pilot, 2026-09-01. `package.json` declared:

```json
"supabase/functions/**/*.ts": ["prettier --write"]
```

and `.prettierignore` had a bare `supabase`. **The ignore wins.** Those 11 files went through the
formatting stage of every commit and came out untouched. The stage reported success, because
`prettier --write` on an ignored file **succeeds at doing nothing**.

> A rule that does nothing is worse than no rule: it's in `package.json`, so it gets believed.
> The exit code ⊥ tell them apart — both are 0.

It surfaced sideways: four files that ! be byte-identical to the template had drifted, and
`prettier --check` called **both sides clean**. `--check` respects the ignore too.

**How to verify it on any repo** — ⊥ read the two files and reason, run it:

```bash
# Does the ignore actually silence a lint-staged glob?
npx prettier --write <a file matched by that glob>   # ⊥ changes → the stage is dead
npx prettier --ignore-path /dev/null --check <same>  # warns → it WAS unformatted
```

∴ `.prettierignore` ! name what is **⊥ ours** (`migrations/`, `seed/`, generated output), never a
whole top-level folder that also holds code the gate claims to format.

## What does ⊥ go in here

Anything that takes **minutes**. A slow hook gets bypassed w/ `--no-verify`, and then it ⊥
exists at all. E2E, Lighthouse, and the DB-backed suites belong in CI.
🔗 `pre-commit-quality-gate.md` (`guarnold-hub/base-proyectos/docs/guides/pre-commit-quality-gate.md`).

## The `lint-staged` block

```jsonc
"lint-staged": {
  "src/**/*.{ts,tsx,js,jsx}": ["prettier --write", "eslint --fix"],
  "{tests,e2e}/**/*.{ts,tsx}": ["prettier --write", "eslint --fix"],
  "supabase/functions/**/*.ts": ["prettier --write"],
  // ! ⊥ forget this one: scripts & tooling are code too, and they're the files
  // nobody notices are unformatted — they ⊥ appear in a UI.
  "{scripts,tools}/**/*.{mjs,cjs,ts}": ["prettier --write"],
  "*.{json,yml,yaml}": ["prettier --write"]
}
```

⚠️ **Every glob here ! survive the `.prettierignore` test above.** Adding a glob that the ignore
swallows is worse than ⊥ adding it: the gate grows a stage that reports success forever.

## [FILL PER PROJECT]

- ⊥ the tsconfig names anymore: stage 3 runs `npm run typecheck` ∴ the repo's `package.json` decides.
- Stage 3 runs `vitest run` with **no paths** — the config decides. If your repo passes paths
  here instead, the config is wrong and the callers are compensating for it: fix the config.
