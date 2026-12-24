/**
 * Tests for the adapter in this same folder.
 *
 * ## Where this file goes
 *
 * The adapter is copied to `supabase/functions/_shared/llm/`, but the test is NOT copied next to
 * it: it goes to `tests/unit/llm/`, with the rest of the unit tests. That's why the imports below
 * are `../../../supabase/...` — they assume exactly that pair of destinations.
 *
 * Put the adapter somewhere else and the only thing to fix is those 3 import lines.
 *
 * ⚠️ The adapter ! be importable from **Node**, ⊥ only from Deno. That is the whole reason this
 * file can exist: a `import … from "https://esm.sh/…"` inside the adapter makes it Deno-only ∴
 * unreachable from vitest, and the layer goes untested. 🔗 `README.md` in this folder.
 *
 * ## What these tests are actually defending
 *
 * ⊥ that the adapter "works" — that **nothing provider-shaped escapes it**. Every assertion here
 * is about the boundary: no `choices`, arguments always parsed, `toolCalls` always an array,
 * HTTP codes collapsed into kinds, and the provider's error body never reaching the user.
 * Those are the invariants that break silently when someone adds a second provider.
 */

import { describe, it, expect, vi, afterEach } from 'vitest'
import { OpenRouterAdapter } from '../../../supabase/functions/_shared/llm/openrouter.ts'
import { LLMError } from '../../../supabase/functions/_shared/llm/types.ts'
import { httpDeLLMError } from '../../../supabase/functions/_shared/llm/http.ts'

function responderCon(cuerpo: unknown, init: { status?: number } = {}) {
  const status = init.status ?? 200
  const fetchMock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => cuerpo,
    text: async () => (typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo)),
  } as unknown as Response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const PEDIDO = { model: 'un/modelo', messages: [{ role: 'user' as const, content: 'hola' }] }

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('OpenRouterAdapter — normalización', () => {
  it('convierte la respuesta cruda en LLMResult y ⊥ deja escapar la forma del proveedor', async () => {
    responderCon({
      choices: [{ message: { content: 'respuesta' }, finish_reason: 'stop' }],
      model: 'el/que-respondio',
      usage: { prompt_tokens: 10, completion_tokens: 4, total_tokens: 14 },
    })

    const resultado = await new OpenRouterAdapter('k').complete(PEDIDO)

    expect(resultado).toEqual({
      content: 'respuesta',
      toolCalls: [],
      model: 'el/que-respondio',
      finishReason: 'stop',
      usage: { promptTokens: 10, completionTokens: 4, totalTokens: 14 },
    })
    // Lo importante: ⊥ hay `choices` en lo que sale.
    expect(resultado).not.toHaveProperty('choices')
  })

  it('devuelve el modelo que RESPONDIÓ, que puede ⊥ ser el pedido', async () => {
    responderCon({
      choices: [{ message: { content: 'x' }, finish_reason: 'stop' }],
      model: 'fallback/otro-modelo',
    })
    const { model } = await new OpenRouterAdapter('k').complete(PEDIDO)
    expect(model).toBe('fallback/otro-modelo')
  })

  it('toolCalls es SIEMPRE un array, aunque el proveedor ⊥ mande el campo', async () => {
    responderCon({ choices: [{ message: { content: 'x' }, finish_reason: 'stop' }] })
    const { toolCalls } = await new OpenRouterAdapter('k').complete(PEDIDO)
    expect(toolCalls).toEqual([])
  })

  it('parsea los argumentos de las tools, que el proveedor manda como string JSON', async () => {
    responderCon({
      choices: [
        {
          message: {
            content: '',
            tool_calls: [
              {
                id: 'call_1',
                function: { name: 'buscar_tarea', arguments: '{"query":"pendientes","limite":5}' },
              },
            ],
          },
          finish_reason: 'tool_calls',
        },
      ],
    })

    const { toolCalls, finishReason } = await new OpenRouterAdapter('k').complete(PEDIDO)

    expect(finishReason).toBe('tool_calls')
    expect(toolCalls).toEqual([
      { id: 'call_1', name: 'buscar_tarea', arguments: { query: 'pendientes', limite: 5 } },
    ])
    // El punto de la capa: el llamador ⊥ hace JSON.parse.
    expect(typeof toolCalls[0].arguments).toBe('object')
  })

  it('argumentos ⊥ parseables → {} en vez de reventar', async () => {
    responderCon({
      choices: [
        {
          message: {
            content: '',
            tool_calls: [{ id: 'c', function: { name: 'rota', arguments: '{esto no es json' } }],
          },
          finish_reason: 'tool_calls',
        },
      ],
    })

    const { toolCalls } = await new OpenRouterAdapter('k').complete(PEDIDO)
    expect(toolCalls[0].arguments).toEqual({})
  })

  it('manda las tools en la forma que espera el proveedor, ⊥ en la nuestra', async () => {
    const fetchMock = responderCon({
      choices: [{ message: { content: 'x' }, finish_reason: 'stop' }],
    })

    await new OpenRouterAdapter('k').complete({
      ...PEDIDO,
      tools: [{ name: 'buscar', description: 'busca', parameters: { type: 'object' } }],
    })

    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body.tools).toEqual([
      {
        type: 'function',
        function: { name: 'buscar', description: 'busca', parameters: { type: 'object' } },
      },
    ])
  })

  it('serializa de vuelta un mensaje de assistant con toolCalls (ida y vuelta)', async () => {
    const fetchMock = responderCon({
      choices: [{ message: { content: 'x' }, finish_reason: 'stop' }],
    })

    await new OpenRouterAdapter('k').complete({
      model: 'm',
      messages: [
        {
          role: 'assistant',
          content: '',
          toolCalls: [{ id: 'c1', name: 'buscar', arguments: { q: 'a' } }],
        },
        { role: 'tool', content: '{"ok":true}', toolCallId: 'c1' },
      ],
    })

    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body.messages[0].tool_calls).toEqual([
      { id: 'c1', type: 'function', function: { name: 'buscar', arguments: '{"q":"a"}' } },
    ])
    expect(body.messages[1].tool_call_id).toBe('c1')
  })

  it('⊥ manda `tools` ni `temperature` si ⊥ se pidieron', async () => {
    const fetchMock = responderCon({
      choices: [{ message: { content: 'x' }, finish_reason: 'stop' }],
    })
    await new OpenRouterAdapter('k').complete(PEDIDO)
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body).not.toHaveProperty('tools')
    expect(body).not.toHaveProperty('temperature')
    expect(body.stream).toBe(false)
  })
})

describe('OpenRouterAdapter — errores normalizados', () => {
  it.each([
    [429, 'rate_limit', true],
    [402, 'no_credits', false],
    [401, 'auth', false],
    [403, 'auth', false],
    [400, 'bad_request', false],
    [500, 'provider_error', true],
    [503, 'provider_error', true],
  ])('HTTP %i → kind %s (retryable: %s)', async (status, kind, retryable) => {
    responderCon('boom', { status })
    const error = await new OpenRouterAdapter('k').complete(PEDIDO).catch((e) => e)

    expect(error).toBeInstanceOf(LLMError)
    expect(error.kind).toBe(kind)
    expect(error.status).toBe(status)
    expect(error.retryable).toBe(retryable)
  })

  it('200 sin choices ⊥ es una respuesta vacía: es malformed_response', async () => {
    responderCon({ choices: [] })
    const error = await new OpenRouterAdapter('k').complete(PEDIDO).catch((e) => e)
    expect(error).toBeInstanceOf(LLMError)
    expect(error.kind).toBe('malformed_response')
  })

  it('fallo de red → kind network, y es reintentable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNRESET')))
    const error = await new OpenRouterAdapter('k').complete(PEDIDO).catch((e) => e)
    expect(error.kind).toBe('network')
    expect(error.retryable).toBe(true)
  })

  it('llamada abortada por el llamador → kind canceled, ⊥ network ni reintentable', async () => {
    const fetchMock = vi.fn((_url: string, init: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener('abort', () =>
          reject(new DOMException('abort', 'AbortError'))
        )
      })
    })
    vi.stubGlobal('fetch', fetchMock)
    const corte = new AbortController()

    const pendiente = new OpenRouterAdapter('k')
      .complete({ ...PEDIDO, signal: corte.signal })
      .catch((e) => e)
    corte.abort()
    const error = await pendiente

    expect(fetchMock.mock.calls[0][1].signal).toBe(corte.signal)
    expect(error).toBeInstanceOf(LLMError)
    expect(error.kind).toBe('canceled')
    expect(error.retryable).toBe(false)
  })

  it('sin API key falla al construirlo, ⊥ recién al llamar', () => {
    expect(() => new OpenRouterAdapter('')).toThrow(LLMError)
  })

  it('el cuerpo del error queda en el mensaje para el log, recortado', async () => {
    responderCon('x'.repeat(2000), { status: 500 })
    const error = await new OpenRouterAdapter('k').complete(PEDIDO).catch((e) => e)
    expect(error.message).toContain('OpenRouter respondió 500')
    expect(error.message.length).toBeLessThan(600)
  })
})

describe('httpDeLLMError — el mensaje correcto produce la acción correcta', () => {
  it.each([
    ['rate_limit', 429],
    ['no_credits', 402],
    ['auth', 400],
    ['bad_request', 500],
    ['network', 502],
    ['provider_error', 502],
    ['malformed_response', 502],
    ['canceled', 499],
  ])('%s → HTTP %i', (kind, status) => {
    const e = new LLMError({ kind: kind as never, provider: 'openrouter', message: 'x' })
    expect(httpDeLLMError(e).status).toBe(status)
  })

  it('⊥ filtra el detalle del proveedor al usuario: puede traer el prompt', () => {
    const e = new LLMError({
      kind: 'provider_error',
      provider: 'openrouter',
      status: 500,
      message: 'OpenRouter respondió 500: {"prompt":"datos privados del usuario"}',
    })
    const { error } = httpDeLLMError(e)
    expect(error).not.toContain('datos privados')
    expect(error).not.toContain('prompt')
  })

  it('un rate limit ⊥ se le muestra al usuario como "algo se rompió"', () => {
    const e = new LLMError({ kind: 'rate_limit', provider: 'openrouter', message: 'x' })
    const { status, error } = httpDeLLMError(e)
    expect(status).toBe(429)
    expect(error.toLowerCase()).toContain('esperá')
  })
})
