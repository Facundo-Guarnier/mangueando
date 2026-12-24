# tools/backup — the backup, and the rehearsal that proves it is one

| File | Copy to | What it is |
|---|---|---|
| `backup-db.mjs` | `tools/backup/` | 4 dumps. The 4th is why this exists |
| `verificar-restore.mjs` | `tools/backup/` | Restores into an **ephemeral** database and asks it questions |

```bash
node tools/backup/backup-db.mjs                    # the LOCAL Supabase
node tools/backup/backup-db.mjs --db-url "<url>"   # a remote one (needs credentials)
node tools/backup/verificar-restore.mjs .backups/<carpeta>
```

Add `.backups/` to `.gitignore` — `backup-db.mjs` **refuses to run** otherwise.

## The template already had this argument. Applied to the keystore, ⊥ to the database.

*"A copy in GitHub Secrets ⊥ count as a backup: it can ⊥ be read back."* Correct, and half-applied.
The other half is the database, and there the same rule says: **a dump nobody has restored is ⊥ a
backup, it's a file.**

🔴 And the real failure mode is ⊥ that Supabase's disk dies. It's **a migration that deletes or
corrupts data**, discovered days later — and by then yesterday's backup has the damage inside it.

## 🔴 What the first rehearsal found, in minutes

Nothing here was deduced by reading. Each error was one layer deeper than the last:

| # | It said | What it means |
|---|---|---|
| 1 | `permission denied for parameter log_min_messages` | The **roles file can ⊥ be restored** — it needs superuser |
| 2 | `must be able to SET ROLE "supabase_admin"` | **⊥ restorable as `postgres`** — the user everyone types |
| 3 | `schema "<app>" does not exist` (in the *auth* dump) | The `auth` dump carries a trigger calling an **app** function, and the app dump has dozens of `auth` references ∴ **neither file restores first** |
| 4 | `schema "graphql" does not exist` | `CREATE EXTENSION … WITH SCHEMA "graphql"` — and no dump creates that schema |
| 5 | `publication "supabase_realtime" does not exist` | Same shape: the platform provides it |
| 6 | `relation "storage.buckets" does not exist` | The dump **has the bucket rows** and ⊥ the table that holds them |

∴ one conclusion, and it's the deliverable:

> **The dump restores onto a new Supabase project, and onto nothing else.** Every missing piece is
> something the platform provides. If the recovery plan said *"I bring up a Postgres and restore"*,
> that plan ⊥ work — and the file set **looks complete**: it weighs what it should, and `pg_dump`
> exited 0.

⚠️ And a detail worth its own line: the **schema** dump creates only the app schema, while the
**data** dump carries `auth` rows. The asymmetry is invisible until something tries to restore it.

## How the rehearsal deals with it

1. **It creates what the dump assumes.** The list is ⊥ hand-written: it comes out of the dump
   itself (schemas referenced + schemas targeted by a `CREATE EXTENSION`, minus the ones it
   creates; same for publications). ∴ it learns about a new one on its own, and it **prints them**
   — that list is the answer to *"what does my backup ⊥ carry?"*.
2. **It passes over `auth` twice.** First pass creates the tables (the trigger fails); then the app
   schema; then `auth` again, and now the trigger lands.
3. **Every step is tolerant, and nothing is swallowed.** Each `ERROR:` is collected and printed.
   Stopping at the first would mean stopping on something that **exists in the real target**. What
   decides pass/fail is the **assertions against the restored database**, ⊥ psql's exit code.

⚠️ Two error shapes are filtered as noise —`already exists` and `multiple primary keys`— because
they're what re-applying the same file produces. Without that cut the report is 26 lines of which
24 are noise, **and a noisy report ⊥ get read**: it's how the docs sweep that shouted 41 times got
turned off. With the cut, the 2 real ones remain.

## The assertions

`auth.users` has rows · identities · **triggers on `auth.users`** · app tables · RLS policies ·
tables with rows.

🔴 The trigger one is the sharpest, and it exists because of finding 3. **Mutant:** take out the
second `auth` pass — the obvious, alphabetical order. The restore looks *perfect*: 2 users, 29
policies, 8 tables with data… and `triggers sobre auth.users: 0`. New signups would ⊥ be set up
correctly, and **only that assertion says so.**

Two more mutants, both red: an empty `data.sql` (`pg_dump` exits 0 on those) → 3 of 6 assertions
fail; a missing file → it stops, ⊥ skips.

## 🔴 The output is credential material

`data.sql` carries `auth.users.encrypted_password` (bcrypt), `auth.sessions` and refresh keys.
Measured: the pilot's local dump has 2 hashes, one per user.

∴ `backup-db.mjs` **refuses to write inside the repo unless the folder is gitignored** — the way
that file ends up published is ⊥ a decision, it's a distracted `git add -A`. The TODO already paid
this lesson once, with a dump of 3 real users.

## What is ⊥ covered — saying it is half the value

- **Storage files.** Buckets ⊥ live in the database. A restore leaves the app with rows pointing at
  images that ⊥ exist. (The bucket **definitions** do travel — see finding 6.)
- **Edge Functions**, secrets, Auth config (providers, mail templates), project API keys.
- **Damage already done.** See the top of this file.
- That the **app boots** against the restored database.

## ⚠️ It expires

A rehearsal that ran once becomes an assumption again in six months, and **nothing announces it**.
Write the date of the last successful rehearsal in the repo. The script says so every time it
passes, which is the only place someone is guaranteed to be reading.
