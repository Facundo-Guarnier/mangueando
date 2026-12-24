# tools/llm — provider-agnostic LLM adapter

Copy into `supabase/functions/_shared/llm/` (or wherever your server code lives). ⊥ import from here.

| File | What it is |
|---|---|
| `types.ts` | The **own** interface: `LLMProvider`, `LLMRequest`, `LLMResult`, `LLMToolCall`, `LLMError` |
| `openrouter.ts` | `OpenRouterAdapter`. One file per provider; add `GeminiAdapter` etc. beside it |
| `http.ts` | `LLMError` → HTTP status + user-facing message |
| `openrouter.test.ts` | The boundary tests. Goes to `tests/unit/llm/`, ⊥ next to the adapter — see its header |

Doc: `llm-adapter.md` (`guarnold-hub/base-proyectos/docs/guides/llm-adapter.md`).

**Copy the test too.** It ships here for a reason: it's the only thing that catches a second
provider quietly leaking its own shape through the layer.

## The rule that makes it worth anything

**Nothing provider-shaped crosses the boundary.** ⊥ `choices[0].message.content`, ⊥ a raw
response object, ⊥ a provider's error class. If it does, you ⊥ abstract anything — you moved the
coupling one file over and added a layer.

The test that proves it is one line:

```ts
expect(resultado).not.toHaveProperty('choices')
```

## What it actually normalizes

Providers agree on "send messages, get text". They differ on **exactly two things**, and those are
the ones worth a layer:

1. **Tool-call arguments.** OpenAI/OpenRouter send a **JSON string**; Gemini sends an object.
   Here they always arrive parsed, and `toolCalls` is always an array — never `undefined`, so the
   caller ⊥ has to ask.
2. **Errors.** HTTP codes → `rate_limit | no_credits | auth | bad_request | provider_error |
   network | malformed_response`, each with `retryable`.

## Wiring it: key resolution stays OUT

```ts
const proveedor = new OpenRouterAdapter(apiKey)   // ← the caller resolved the key
const { content, toolCalls } = await proveedor.complete({ model, messages, tools })
```

The adapter ⊥ read env vars and ⊥ touch the DB. Reasons: BYOK means the key may come from the
user's row; and a module that reads `Deno.env` at import time ⊥ be tested from vitest.

⚠️ **⊥ URL imports in these files.** `import … from "https://esm.sh/…"` makes them Deno-only ∴
untestable from a Node test runner. That is how a codebase ends up with three LLM integrations and
zero tests.

## Streaming

Deliberately **⊥ implemented**. The contract is documented in `types.ts`: whatever streaming
returns, it ! end as the same `LLMResult`, or every caller grows two code paths and the
abstraction breaks exactly where it's needed most.

⊥ implement it until something streams: an unexercised `stream()` is worse than none — it looks
available.
