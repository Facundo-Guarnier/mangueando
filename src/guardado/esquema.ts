import { z } from 'zod'
import { parsearFecha, parsearInstante } from '@/lib/fechas'
import { ALTERNATIVAS_COMPRA, LIMITES_COMPRA } from '@/motor/cuotas'
import { IMPAGOS, SISTEMAS } from '@/motor/prestamo'
import { DESTINOS, LIMITES_SIMULADOR, SERIES } from '@/motor/simulador'
import { LIMITES_SUPUESTOS, PLAZOS_UVA } from '@/motor/supuestos'
import { VISTAS } from '@/motor/vistas'

// Sin esto Zod prueba `new Function`, y la CSP lo bloquea con un error en la consola.
z.config({ jitless: true })

const numero = ({ min, max, entero }: { min: number; max: number; entero?: boolean }) => {
  const base = z.number().min(min).max(max)
  return entero ? base.int() : base
}

const fecha = z.string().refine((f) => parsearFecha(f) !== null)

export const esquemaSupuestos = z.object({
  inflacion: numero(LIMITES_SUPUESTOS.inflacion),
  dolarPrecio: numero(LIMITES_SUPUESTOS.dolarPrecio),
  dolarVariacion: numero(LIMITES_SUPUESTOS.dolarVariacion),
  dolarInflacion: numero(LIMITES_SUPUESTOS.dolarInflacion),
  cuentaTna: numero(LIMITES_SUPUESTOS.cuentaTna),
  cuentaTope: numero(LIMITES_SUPUESTOS.cuentaTope).nullable(),
  plazoFijoTna: numero(LIMITES_SUPUESTOS.plazoFijoTna),
  uvaTna: numero(LIMITES_SUPUESTOS.uvaTna),
  uvaPlazo: z.literal([...PLAZOS_UVA]),
  uvaVariacion: numero(LIMITES_SUPUESTOS.uvaVariacion).nullable(),
  prestamoTna: numero(LIMITES_SUPUESTOS.prestamoTna),
})

/** De dónde salió un valor que se puede precargar. Uno `manual` no se pisa nunca. */
export const esquemaOrigen = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('inicial') }),
  z.object({ tipo: z.literal('bcra'), fecha }),
  z.object({ tipo: z.literal('manual') }),
])

export const esquemaSimulador = z.object({
  entrada: z.object({
    capital: numero(LIMITES_SIMULADOR.capital),
    dias: numero(LIMITES_SIMULADOR.dias),
    aporte: numero(LIMITES_SIMULADOR.aporte),
    aporteConInflacion: z.boolean(),
    plazoFijoAcumula: z.boolean(),
    sistema: z.enum(SISTEMAS),
    destino: z.enum(DESTINOS),
    impago: z.enum(IMPAGOS),
    impagoDesde: numero(LIMITES_SIMULADOR.impagoDesde),
    impagoRecupera: numero(LIMITES_SIMULADOR.impagoRecupera),
  }),
  vista: z.enum(VISTAS),
  medida: z.enum(['capital', 'ganancia']),
  ocultas: z.array(z.enum(SERIES)),
})

export const esquemaCuotas = z.object({
  contado: numero(LIMITES_COMPRA.contado).nullable(),
  cuotas: numero(LIMITES_COMPRA.cuotas),
  /** Si `monto` es lo de cada cuota o la suma de todas. */
  carga: z.enum(['importe', 'total']),
  monto: numero(LIMITES_COMPRA.importeCuota).nullable(),
  diasPrimera: numero(LIMITES_COMPRA.diasPrimera),
  activas: z.array(z.enum(ALTERNATIVAS_COMPRA)),
})

const comunEscenario = {
  id: z.string().min(1).max(100),
  nombre: z.string().trim().min(1).max(80),
  creado: z.string().refine((i) => parsearInstante(i) !== null),
  /** Van adentro: si después cambian los de la app, el escenario sigue dando lo mismo. */
  supuestos: esquemaSupuestos,
}
export const esquemaEscenario = z.discriminatedUnion('herramienta', [
  z.object({ ...comunEscenario, herramienta: z.literal('cuotas'), datos: esquemaCuotas }),
  z.object({ ...comunEscenario, herramienta: z.literal('simulador'), datos: esquemaSimulador }),
])

export const esquemaDatos = z.object({
  version: z.literal(1),
  supuestos: esquemaSupuestos,
  origenes: z.object({ inflacion: esquemaOrigen, dolarPrecio: esquemaOrigen }),
  /** Solo cambia cómo se escriben las tasas: siempre se guardan como TNA. */
  tasasComo: z.enum(['tna', 'mensual']),
  simulador: esquemaSimulador,
  cuotas: esquemaCuotas,
  escenarios: z.array(esquemaEscenario),
})

export type Origen = z.infer<typeof esquemaOrigen>
export type DatosSimulador = z.infer<typeof esquemaSimulador>
export type DatosCuotas = z.infer<typeof esquemaCuotas>
export type Escenario = z.infer<typeof esquemaEscenario>
export type Datos = z.infer<typeof esquemaDatos>
export type SupuestoPrecargable = keyof Datos['origenes']
