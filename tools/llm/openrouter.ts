import type {
  LLMFinishReason,
  LLMMessage,
  LLMProvider,
  LLMRequest,
  LLMResult,
  LLMToolCall,
} from './types.ts'
import { LLMError } from './types.ts'

const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions'

/** Forma cruda de OpenRouter. Vive SOLO en este archivo — ⊥ cruza el borde de `LLMResult`. */
interface RespuestaCruda {
  choices?: Array<{
    message?: {
      content?: string | null
      tool_calls?: Array<{
        id?: string
        function?: { name?: string; arguments?: string }
      }>
    }
    finish_reason?: string
  }>
  model?: string
  usage?: {
    prompt_tokens?: number
    completion_tokens?: number
    total_tokens?: number
  }
}

function aRazon(valor: string | undefined): LLMFinishReason {
  switch (valor) {
    case 'stop':
    case 'length':
    case 'tool_calls':
    case 'content_filter':
      return valor
    default:
      return 'unknown'
  }
}

/**
 * Los argumentos vienen como **string JSON**. Un modelo puede mandar algo que ⊥ parsea.
 * Devolver `{}` en vez de explotar es deliberado: una tool con argumentos vacíos falla con un
 * mensaje del dominio ("falta el parámetro X"), que es diagnosticable; un `SyntaxError` crudo
 * subiendo desde acá ⊥ dice qué herramienta ni qué mandó el modelo.
 */
function parsearArgumentos(crudo: string | undefined, nombre: string): Record<string, unknown> {
  if (!crudo) return {}
  try {
    const parsed = JSON.parse(crudo)
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {}
  } catch {
    console.error(`[openrouter] argumentos ⊥ parseables para la tool "${nombre}":`, crudo)
    return {}
  }
}

/** Mensaje del dominio → forma de OpenAI/OpenRouter. */
function aMensajeCrudo(m: LLMMessage): Record<string, unknown> {
  const base: Record<string, unknown> = { role: m.role, content: m.content }
  if (m.toolCallId) base.tool_call_id = m.toolCallId
  if (m.toolCalls?.length) {
    base.tool_calls = m.toolCalls.map((tc) => ({
      id: tc.id,
      type: 'function',
      function: { name: tc.name, arguments: JSON.stringify(tc.arguments) },
    }))
  }
  return base
}

export class OpenRouterAdapter implements LLMProvider {
  readonly nombre = 'openrouter'

  constructor(private readonly apiKey: string) {
    if (!apiKey) {
      throw new LLMError({
        kind: 'auth',
        provider: 'openrouter',
        message: 'OpenRouterAdapter necesita una API key. Resolver la clave es del llamador.',
      })
    }
  }

  async complete(request: LLMRequest): Promise<LLMResult> {
    let respuesta: Response
    try {
      respuesta = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: request.model,
          messages: request.messages.map(aMensajeCrudo),
          ...(request.tools?.length
            ? {
                tools: request.tools.map((t) => ({
                  type: 'function',
                  function: {
                    name: t.name,
                    description: t.description,
                    parameters: t.parameters,
                  },
                })),
              }
            : {}),
          ...(request.temperature !== undefined ? { temperature: request.temperature } : {}),
          ...(request.maxTokens !== undefined ? { max_tokens: request.maxTokens } : {}),
          stream: false,
        }),
        signal: request.signal,
      })
    } catch (e) {
      if (request.signal?.aborted) {
        throw new LLMError({
          kind: 'canceled',
          provider: this.nombre,
          message: 'La consulta a OpenRouter la canceló el llamador',
        })
      }
      throw new LLMError({
        kind: 'network',
        provider: this.nombre,
        message: e instanceof Error ? e.message : 'Fallo de red hablando con OpenRouter',
      })
    }

    if (!respuesta.ok) {
      throw new LLMError({
        kind: this.clasificar(respuesta.status),
        provider: this.nombre,
        status: respuesta.status,
        message: await this.detalle(respuesta),
      })
    }

    let cruda: RespuestaCruda
    try {
      cruda = (await respuesta.json()) as RespuestaCruda
    } catch {
      throw new LLMError({
        kind: 'malformed_response',
        provider: this.nombre,
        message: 'OpenRouter devolvió 200 con un cuerpo que ⊥ es JSON',
      })
    }

    const choice = cruda.choices?.[0]
    if (!choice) {
      // 200 sin choices pasa cuando el modelo esta caido del lado del gateway. Es su propio caso:
      // devolver `content: ""` haria que el llamador crea que el modelo no tuvo nada que decir.
      throw new LLMError({
        kind: 'malformed_response',
        provider: this.nombre,
        message: 'OpenRouter devolvió 200 sin ninguna opción en `choices`',
      })
    }

    const toolCalls: LLMToolCall[] = (choice.message?.tool_calls ?? []).map((tc, i) => {
      const nombre = tc.function?.name ?? ''
      return {
        id: tc.id ?? `tool_${i}`,
        name: nombre,
        arguments: parsearArgumentos(tc.function?.arguments, nombre),
      }
    })

    return {
      content: choice.message?.content ?? '',
      toolCalls,
      model: cruda.model ?? request.model,
      finishReason: aRazon(choice.finish_reason),
      ...(cruda.usage
        ? {
            usage: {
              promptTokens: cruda.usage.prompt_tokens ?? 0,
              completionTokens: cruda.usage.completion_tokens ?? 0,
              totalTokens: cruda.usage.total_tokens ?? 0,
            },
          }
        : {}),
    }
  }

  private clasificar(status: number) {
    if (status === 401 || status === 403) return 'auth' as const
    if (status === 402) return 'no_credits' as const
    if (status === 429) return 'rate_limit' as const
    if (status >= 500) return 'provider_error' as const
    return 'bad_request' as const
  }

  /** El cuerpo del error se lee para el LOG. ⊥ se le muestra al usuario: puede traer el prompt. */
  private async detalle(respuesta: Response): Promise<string> {
    let cuerpo = ''
    try {
      cuerpo = await respuesta.text()
    } catch {
      /* el cuerpo es opcional: el status ya alcanza para clasificar */
    }
    return `OpenRouter respondió ${respuesta.status}${cuerpo ? `: ${cuerpo.slice(0, 500)}` : ''}`
  }
}
