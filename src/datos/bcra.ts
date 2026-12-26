import { z } from 'zod'
import { parsearFecha } from '@/lib/fechas'
import { LIMITES_SUPUESTOS } from '@/motor/supuestos'
import { interanualATasa30 } from '@/motor/tasas'

/** API de estadísticas del Banco Central. Solo inflación y dólar: las tasas las carga el usuario. */
const URL_BASE = 'https://api.bcra.gob.ar/estadisticas/v4.0/monetarias'
const CLAVE = 'mangueando:bcra:v1'
const ESPERA_MS = 10_000
export const VIGENCIA_MS = 6 * 60 * 60 * 1000

z.config({ jitless: true })

const VARIABLES = {
  /** Tipo de cambio minorista, promedio vendedor. */
  dolar: 4,
  inflacionMensual: 27,
  /** Mediana de lo que esperan los analistas para los próximos 12 meses, en % interanual. */
  inflacionEsperada: 29,
} as const

const esquemaDato = z.object({
  valor: z.number(),
  fecha: z.string().refine((f) => parsearFecha(f) !== null),
})
const esquemaRespuesta = z.object({
  results: z.array(z.object({ detalle: z.array(esquemaDato).min(1) })).min(1),
})
const esquemaDatosBcra = z.object({
  consultado: z.number(),
  /** Pesos por dólar. */
  dolar: esquemaDato,
  /** Fracción cada 30 días. */
  inflacionMensual: esquemaDato,
  /** Fracción cada 30 días. */
  inflacionEsperada: esquemaDato,
})

export type DatoBcra = z.infer<typeof esquemaDato>
export type DatosBcra = z.infer<typeof esquemaDatosBcra>

async function pedirVariable(id: number, pedir: typeof fetch): Promise<DatoBcra> {
  const respuesta = await pedir(`${URL_BASE}/${id}?limit=1`, {
    signal: AbortSignal.timeout(ESPERA_MS),
  })
  if (!respuesta.ok)
    throw Object.assign(new Error(`BCRA respondió ${respuesta.status}`), {
      status: respuesta.status,
    })
  return esquemaRespuesta.parse(await respuesta.json()).results[0].detalle[0]
}

function exigirRango(dato: DatoBcra, { min, max }: { min: number; max: number }): DatoBcra {
  if (dato.valor < min || dato.valor > max)
    throw new Error('El BCRA informó un valor fuera de rango')
  return dato
}

export async function consultarBcra(
  ahora: number,
  pedir: typeof fetch = (...a) => fetch(...a)
): Promise<DatosBcra> {
  const [dolar, mensual, esperada] = await Promise.all([
    pedirVariable(VARIABLES.dolar, pedir),
    pedirVariable(VARIABLES.inflacionMensual, pedir),
    pedirVariable(VARIABLES.inflacionEsperada, pedir),
  ])
  return {
    consultado: ahora,
    dolar: exigirRango(dolar, LIMITES_SUPUESTOS.dolarPrecio),
    inflacionMensual: exigirRango(
      { ...mensual, valor: mensual.valor / 100 },
      LIMITES_SUPUESTOS.inflacion
    ),
    inflacionEsperada: exigirRango(
      { ...esperada, valor: interanualATasa30(esperada.valor / 100) },
      LIMITES_SUPUESTOS.inflacion
    ),
  }
}

export function leerCacheBcra(): DatosBcra | null {
  try {
    const leido = esquemaDatosBcra.safeParse(JSON.parse(localStorage.getItem(CLAVE) ?? 'null'))
    return leido.success ? leido.data : null
  } catch {
    return null
  }
}

export function guardarCacheBcra(datos: DatosBcra): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(datos))
  } catch {
    // Es solo una copia: sin ella se vuelve a consultar.
  }
}
