/**
 * Interfaz PROPIA para hablar con un LLM.
 *
 * La regla que la justifica: si esto devolviera el objeto crudo del proveedor, ⊥ se abstrajo nada
 * — solo se movió el acoplamiento un archivo más allá. Por eso ⊥ hay ningún `choices[0].message`
 * cruzando este borde: eso vive adentro del adapter y muere ahí.
 *
 * ⊥ importar nada por URL en este archivo ni en los adapters: se testean desde vitest (Node), ⊥
 * desde Deno. Un `import ... from "https://esm.sh/..."` los vuelve interoperables solo con Deno
 * ∴ intesteables, que es como se llegó a tener 3 integraciones sin un solo test.
 */

export type LLMRole = 'system' | 'user' | 'assistant' | 'tool'

/** Herramienta que el modelo pidió ejecutar. */
export interface LLMToolCall {
  id: string
  name: string
  /**
   * Argumentos **ya parseados**.
   *
   * Los proveedores los mandan como string JSON (OpenAI/OpenRouter) o como objeto (Gemini).
   * Normalizarlo acá es medio motivo de que esta capa exista: si no, cada llamador hace su
   * `JSON.parse` con su propio try/catch, y el que se olvida revienta en runtime con un
   * argumento raro del modelo.
   */
  arguments: Record<string, unknown>
}

export interface LLMMessage {
  role: LLMRole
  content: string
  /** Solo con `role: 'tool'` — a qué `LLMToolCall` responde. */
  toolCallId?: string
  /** Solo con `role: 'assistant'` — lo que el modelo pidió ejecutar. */
  toolCalls?: LLMToolCall[]
}

export interface LLMTool {
  name: string
  description: string
  /** JSON Schema de los parámetros. */
  parameters: Record<string, unknown>
}

export interface LLMRequest {
  model: string
  messages: LLMMessage[]
  tools?: LLMTool[]
  temperature?: number
  maxTokens?: number
  /**
   * Corta la llamada en vuelo. Lo dispara el llamador cuando el resultado ya ⊥ le sirve (el usuario
   * canceló): esperar una respuesta que se va a tirar es pagar tokens por nada. Abortada → `LLMError`
   * `canceled`.
   */
  signal?: AbortSignal
}

export interface LLMUsage {
  promptTokens: number
  completionTokens: number
  totalTokens: number
}

export type LLMFinishReason = 'stop' | 'length' | 'tool_calls' | 'content_filter' | 'unknown'

export interface LLMResult {
  content: string
  /** **Siempre** un array. Nunca `undefined`: obliga a que el llamador ⊥ tenga que preguntarse. */
  toolCalls: LLMToolCall[]
  /** El modelo que respondió de verdad, ⊥ el que se pidió. Pueden diferir (fallback del gateway). */
  model: string
  usage?: LLMUsage
  finishReason: LLMFinishReason
}

/**
 * Categorías de falla, normalizadas.
 *
 * Sin esto cada llamador traduce códigos HTTP a mano y se equivoca distinto. Ya pasó: el mismo
 * 429 tenía mensaje propio en una función y en las otras dos caía en un "AI Gateway error" 500
 * genérico, que le dice al usuario que reintente cuando lo que hay que hacer es esperar.
 */
export type LLMErrorKind =
  | 'auth' // 401 — clave inválida o ausente
  | 'rate_limit' // 429 — esperar
  | 'no_credits' // 402 — ⊥ se arregla reintentando
  | 'bad_request' // 400 — la request está mal armada; es un bug nuestro
  | 'provider_error' // 5xx
  | 'network' // ⊥ hubo respuesta
  | 'malformed_response' // hubo respuesta pero ⊥ tiene la forma esperada
  | 'canceled' // la cortó el llamador (`signal`) — ⊥ es un fallo, ⊥ se reintenta

export class LLMError extends Error {
  readonly kind: LLMErrorKind
  readonly provider: string
  readonly status?: number
  /**
   * Si reintentar puede servir. 🔗 `guarnold-hub/base-proyectos/docs/guides/estados-y-errores.md`: reintentar un 4xx del
   * cliente solo demora el mensaje, y reintentar a ciegas una mutación duplica escrituras.
   */
  readonly retryable: boolean

  constructor(params: { kind: LLMErrorKind; provider: string; message: string; status?: number }) {
    super(params.message)
    this.name = 'LLMError'
    this.kind = params.kind
    this.provider = params.provider
    this.status = params.status
    this.retryable =
      params.kind === 'rate_limit' || params.kind === 'provider_error' || params.kind === 'network'
  }
}

/**
 * El contrato. Un adapter por proveedor.
 *
 * ## Streaming — decidido y ⊥ implementado (2026-08-25)
 *
 * Hoy **⊥ hay ningún llamador que streamee**: las 3 edge functions mandan `stream: false`.
 * Escribir un `stream()` que nadie ejercita es peor que ⊥ tenerlo — es código sin probar que
 * parece disponible. Cuando haga falta, la firma que corresponde es:
 *
 * ```ts
 * stream(request: LLMRequest): AsyncIterable<{ delta: string; toolCalls?: LLMToolCall[] }>
 * ```
 *
 * Lo que **sí** se decidió ahora, porque es lo caro de cambiar después: el resultado de un
 * stream ! terminar siendo el mismo `LLMResult`. Si streamear devolviera otra forma, cada
 * llamador tendría dos caminos y la abstracción se rompe justo donde más se necesita.
 */
export interface LLMProvider {
  /** Para logs y para el `provider` de `LLMError`. */
  readonly nombre: string
  complete(request: LLMRequest): Promise<LLMResult>
}
