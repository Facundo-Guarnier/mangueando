# tools/paginacion — fetch a WHOLE set from PostgREST

Copy `paginar.ts` to `src/lib/`, the test to `tests/unit/lib/`.

| File | What it is |
|---|---|
| `paginar.ts` | `traerTodo(que, pagina)` — pages until a short page comes back, throws on error |
| `paginar.test.ts` | 5 tests. **Copy it** — the 1000-row boundary is the case nobody writes by hand |

## Two silent failures, ⊥ one

**1. The row cap.** PostgREST answers at most `db-max-rows` (Supabase default **1000**) and ⊥ warn:
it returns the first 1000 with a `200`. Verify yours, ⊥ assume:

```bash
docker inspect $(docker ps -q -f name=rest) | grep MAX_ROWS   # PGRST_DB_MAX_ROWS=1000
```

Any query that scans "all of X" past that mark is **wrong and looks fine**.

**2. The swallowed error.** A `PostgrestError` ⊥ throw — it arrives as `{ data: null, error }`. So
the very common `(res.data ?? [])` turns *"the query failed"* into **an empty list**, collapsing the
two states the UI ! keep apart. 🔗 `estados-y-errores.md`.

`traerTodo` throws instead. The caller's existing `catch` lights up the error state.

## ⚠️ The order ! end in a unique column

```ts
.order('position').order('id').range(desde, hasta)
```

`.range()` over a non-unique column is ⊥ deterministic between rows sharing the value: the same row
shows at the end of one page and the start of the next (**duplicate**) while another is **skipped**.
🔗 `AGENTS.md §3b`.

Paid twice in the source repo before this file existed — chat pagination and the "export everything"
zip. Both silent: the chat lost messages from history, the export produced an incomplete backup
w/ a "done" toast.

## When ⊥ to use it

`traerTodo` brings **everything into memory**. That's right for an export or a full sync, and wrong
for a feed: 50k rows in the browser is its own failure. If the set can grow without bound, the fix
is ⊥ paging faster — it's ⊥ loading it all (server-side filter, virtualized list, an RPC that
aggregates). Use this where "all of it" is genuinely the requirement.
