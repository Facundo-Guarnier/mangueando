import { factorAcumulado } from './tasas'
import { exigir, revisarNumero, type Problema } from './validacion'

export const PLAZOS_UVA = [90, 180, 365] as const
export type PlazoUva = (typeof PLAZOS_UVA)[number]

/** Lo que comparten las dos herramientas. Tasas y variaciones en fracción. */
export interface Supuestos {
  /** Cada 30 días. */
  inflacion: number
  /** Pesos por dólar, hoy. */
  dolarPrecio: number
  /** Cada 30 días. */
  dolarVariacion: number
  /** Inflación en dólares, por año. */
  dolarInflacion: number
  cuentaTna: number
  /** Saldo hasta el que la cuenta paga interés; `null` = sin tope. Solo lo usa «cuota o efectivo». */
  cuentaTope: number | null
  plazoFijoTna: number
  /** Tasa que se suma al ajuste por UVA. */
  uvaTna: number
  uvaPlazo: PlazoUva
  /** Cada 30 días; `null` = igual a la inflación. */
  uvaVariacion: number | null
  prestamoTna: number
}

export const LIMITES_SUPUESTOS = {
  inflacion: { min: -0.5, max: 1 },
  dolarPrecio: { min: 0.01, max: 1e12 },
  dolarVariacion: { min: -0.5, max: 1 },
  dolarInflacion: { min: -0.5, max: 10 },
  cuentaTna: { min: 0, max: 1000 },
  cuentaTope: { min: 0, max: 1e15 },
  plazoFijoTna: { min: 0, max: 1000 },
  uvaTna: { min: 0, max: 1000 },
  uvaVariacion: { min: -0.5, max: 1 },
  prestamoTna: { min: 0, max: 1000 },
} as const

export function revisarSupuestos(s: Supuestos): Problema[] {
  const problemas: Problema[] = []
  for (const campo of Object.keys(LIMITES_SUPUESTOS) as (keyof typeof LIMITES_SUPUESTOS)[]) {
    const valor = s[campo]
    if (valor === null && (campo === 'cuentaTope' || campo === 'uvaVariacion')) continue
    problemas.push(...revisarNumero(campo, valor, LIMITES_SUPUESTOS[campo]))
  }
  if (!PLAZOS_UVA.includes(s.uvaPlazo))
    problemas.push({ campo: 'uvaPlazo', motivo: 'no_permitido' })
  return problemas
}

export const exigirSupuestos = (s: Supuestos): void => exigir(revisarSupuestos(s))

export const variacionUva = (s: Supuestos): number => s.uvaVariacion ?? s.inflacion

/** Cuánto se multiplica un plazo fijo UVA a los `dias` de constituido (hasta el plazo). */
export const factorUva = (s: Supuestos, dias: number): number =>
  factorAcumulado(variacionUva(s), dias) * (1 + (s.uvaTna * dias) / 365)

/** Precio del dólar en el día `d`. No depende de cuánto dure la simulación. */
export const precioDolar = (s: Supuestos, dia: number): number =>
  s.dolarPrecio * factorAcumulado(s.dolarVariacion, dia)
