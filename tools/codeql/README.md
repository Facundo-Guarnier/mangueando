# tools/codeql — the only tool in the chain that **follows a value**

| File | Copy to | What it is |
|---|---|---|
| `../../.github/workflows/codeql.yml` | `.github/workflows/codeql.yml` | The workflow. It lives in the template's `.github/` (⊥ in this folder). **⊥ needs a build step** — see §4 |

⚠️ **Read §4 before installing.** In a private repo this costs Actions minutes. **7 of these repos
are client repos and private** ∴ installing there is a money decision, ⊥ a checkbox.

## 1. What CodeQL finds that the rest of the chain ⊥

The stack already has three static layers and **⊥ one of them follows a value across files**:

| Tool | Looks at | Blind to |
|---|---|---|
| `splinter` | the **database** — RLS, policies, `SECURITY DEFINER` | all of the app code |
| Sonar | smells, duplication, complexity, coverage | a flow that crosses 3 modules |
| `gitleaks` | literal secrets in the diff | anything that ⊥ look like a key |
| **CodeQL** | **taint tracking**: source of input → dangerous sink | see §4 |

Concrete in this stack. `dangerouslySetInnerHTML` is used **with DOMPurify**, which is the right
call — but the sanitizer is a *call*, ⊥ a property of the type, and nothing in the chain checks it
is still on the path:

```
useSearchParams().get('nota')      ← source: value from the URL, attacker-controlled
   ↓  src/hooks/useNota.ts         (passes it through a mapper)
   ↓  src/lib/formato.ts           (wraps it in HTML) ← the sanitizer is ⊥ here
   ↓  src/components/Nota.tsx      dangerouslySetInnerHTML={{ __html: html }}   ← sink
```

Every file in that chain reads clean on its own. Sonar sees a normal function, and
`grep dangerouslySetInnerHTML` finds the sink with a `__html` that **looks sanitized because two
files ago it was**. Taint tracking says *this value reaches that sink*, and that is why the piece
is ⊥ redundant with what is installed.

Same shape in an Edge Function: a field of the request body reaching a `fetch()` URL (SSRF) or a
string-concatenated query. ⚠️ but read §4 on Deno before assuming coverage there.

## 2. Report mode, and the criterion to harden it

It starts **⊥ failing the build**, on purpose: *a gate that screams on day one gets disabled on
day two*. The workflow says, in a box, **the exact line to change**.

But the real cost of hardening too early ⊥ that people turn it off — it's that **the first PR
inherits the whole historical backlog**, none of it its author's. That is the measured
`react-doctor` case: `--fail-on error` on a trigger that ⊥ fired in 3 months, holding 9 errors
(🔗 `guarnold-hub/base-proyectos/docs/guides/code-review-automatizado.md §2b`).

**The criterion, and it is countable — ⊥ "when we're ready":**

1. The mutant of §3 was run and **seen going red**. ⊥ negotiable, ⊥ first.
2. **Open alerts of severity `error` = 0**, and each one that got there was closed by a **fix or a
   dismissal with a written reason** — ⊥ by a bulk dismiss (§5).
3. **≥ 4 consecutive weekly runs** with no new `error` alert. Four, because that is what proves the
   number is the repo's real state and ⊥ the tail of the cleanup week.
4. Only then: flip the line, and only for `error`. `warning` stays in report mode.

Reaching 1-3 makes the flip cheap. Skipping to 4 is how the piece dies.

## 3. 🔴 The mutant — the piece is ⊥ installed until this went red

A SAST that was never seen finding anything is a green light wired to nothing
(🔗 `guarnold-hub/base-proyectos/docs/principles/chequeos-que-mienten.md §4`).

⚠️ **⊥ add this to the app.** Temporary file, own branch, deleted after.

```tsx
// src/paginas/MutanteCodeQL.tsx — TEMPORARY. Delete after verifying.
import { useSearchParams } from 'react-router-dom'

export function MutanteCodeQL() {
  const [params] = useSearchParams()
  const nota = params.get('nota') ?? ''      // ← source: attacker controls the URL
  const html = '<p>' + nota + '</p>'         // ← ⊥ sanitizer. This is the bug
  return <div dangerouslySetInnerHTML={{ __html: html }} />   // ← sink
}
```

**How to run it**, and it ! be the PR path, ⊥ a local run:

```bash
git checkout -b mutante/codeql
# create the file above
git commit -am "mutante: XSS deliberado, borrar" && git push -u origin mutante/codeql
gh pr create --base dev --title "MUTANTE — no mergear" --body "verificacion de codeql"
gh run watch                       # ~3-6 min
gh pr checks                       # the CodeQL job ! be green: report mode
```

**What ! appear** — in the repo's **Security → Code scanning** tab, a new alert of the
**client-side cross-site scripting** family (⊥ transcribing the query id here: confirm it in the
alert itself), with the **path** drawn from `params.get('nota')` to the
`dangerouslySetInnerHTML`. That path is the point: the alert ⊥ say "you used a dangerous API",
it says *this value reaches it*.

**If ⊥ it appears, the piece is ⊥ installed even though the workflow says green.** In order:
did the job run at all (`gh run list --workflow=codeql.yml`) · did it die at upload
(`security-events: write` missing) · is Code scanning enabled for the repo · does the file live
under a path the analysis excludes.

💡 Second mutant, cheaper and worth it: **delete `security-events: write`** from the job and push.
The run ! go **red at the upload step**. If it stays green, something is scanning nothing.

## 4. ⚠️ Honest limits — what this does ⊥ cover

- **⊥ the database.** ⊥ tables without RLS, ⊥ a policy `FOR ALL ... USING` missing its
  `WITH CHECK`, ⊥ an exposed column. That is `splinter` + `pgTAP`, and in a Supabase app it is
  **the higher-return tool of the two**. CodeQL ⊥ replace it and ⊥ overlap with it.
- **⊥ the Deno runtime of the Edge Functions.** It parses them as TS ∴ it can see a flow inside a
  function's source, but Deno's permission model, the `Deno.*` APIs and the `serve()` boundary are
  ⊥ what its JS libraries model. **Treat any Edge Function result as unconfirmed** until a mutant
  planted *in an Edge Function* was seen going red. Same rule as §3, applied per surface.
- **⊥ the built bundle.** Source only ∴ what a dependency injects at build time is invisible here.
  That is SCA (`npm audit` over the **lockfile**, ⊥ over `node_modules` — 🔗
  `code-review-automatizado.md §2b`).
- **⊥ the deploy.** Headers, CSP and redirects are `tools/headers`.
- **⊥ business logic.** "This user can see another tenant's data" is ⊥ a taint flow; it is a test.

**And the cost, in full.** Code scanning is **free only on public repos**. On a private repo every
run bills against the account's Actions minutes at the private multiplier. Rough order for a SPA
of this size: **~4 min/run × (pushes to an open PR to `main` + 1 weekly)**. A quiet repo costs ~16 min/month for
the schedule alone.

∴ **on the 7 client repos this is a budget line, ⊥ a checkbox**, and it decides whether the piece
can be installed there at all. Cheapest honest reduction if the answer is "⊥ affordable": keep the
`schedule` and drop the `pull_request` trigger — you lose immediacy, ⊥ coverage. Dropping the
`schedule` instead saves less and costs more: it is what freezes the verdict on a quiet repo.

## 5. What to do with an alert — and how a SAST dies

They live in **Security → Code scanning**, ⊥ in the PR checks (that's what report mode means: the
check is green and the finding is in the tab). On a PR they also show as an annotation on the diff.

A real one: fix it. A false positive: **Dismiss** on that one alert, choosing a reason
(*False positive* / *Used in tests* / *Won't fix*) and **writing why**, next to it.

🔴 **Bulk-dismissing is how a SAST dies**, and it is ⊥ a discipline problem — it's the arithmetic.
A first run on an existing repo returns dozens; "Select all → Dismiss" is one click and it looks
like cleanup. What it actually does:

- it dismisses **the true positives mixed into the batch**, permanently and silently;
- it leaves **0 open alerts**, which reads identical to a clean repo — the green that verified
  nothing, exactly the failure `chequeos-que-mienten.md` is about;
- and it ⊥ leave a reason ∴ six months on, nobody can tell which were false and which were traded
  away.

Same rule as the react-doctor suppressions: **one by one, with the reason beside it, never the
whole rule off.** And ⚠️ before dismissing a *security* one, measure it against the real system —
the warning that looked false is what forced reading the policies and found the missing
`WITH CHECK`. It was a false positive **and** it was the most valuable alert of the batch.
