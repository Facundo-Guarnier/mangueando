/** Préstamo a otra persona: cronograma pactado y lo que se cobra de verdad si hay impago. */

export const SISTEMAS = ['frances', 'aleman', 'americano'] as const
export type SistemaPrestamo = (typeof SISTEMAS)[number]

export const IMPAGOS = ['ninguno', 'solo_interes', 'total'] as const
export type Impago = (typeof IMPAGOS)[number]

export interface CuotaPactada {
  capital: number
  interes: number
  cuota: number
  /** Capital que queda por devolver después de esta cuota. */
  saldo: number
}

/** `(1 − (1 + r)^−k) ÷ r`, sin perder precisión con tasas chicas ni grandes. */
function anualidad(r: number, k: number): number {
  return r === 0 ? k : -Math.expm1(-k * Math.log1p(r)) / r
}

/**
 * Cronograma pactado. En el francés cada saldo sale de su fórmula cerrada y no de restar cuota a cuota: restando, el error de
 * redondeo crece como `(1 + r)^k` y con tasas y plazos extremos el saldo deja de tener sentido.
 */
export function armarCronograma(
  capital: number,
  tasa30: number,
  cuotas: number,
  sistema: SistemaPrestamo
): CuotaPactada[] {
  const saldoTras = (k: number): number => {
    if (k === cuotas) return 0
    if (sistema === 'americano') return capital
    if (sistema === 'aleman') return (capital * (cuotas - k)) / cuotas
    return (capital * anualidad(tasa30, cuotas - k)) / anualidad(tasa30, cuotas)
  }
  const cuotaFrancesa = capital / anualidad(tasa30, cuotas)
  // En la francesa el capital de la cuota k es `cuota × (1 + r)^−(n − k + 1)`: no se resta de la cuota.
  const capitalDe = (k: number): number => {
    if (sistema === 'americano') return k === cuotas ? capital : 0
    if (sistema === 'aleman') return capital / cuotas
    return cuotaFrancesa * Math.exp(-(cuotas - k + 1) * Math.log1p(tasa30))
  }
  return Array.from({ length: cuotas }, (_, i) => {
    const k = i + 1
    const interes = (k === 1 ? capital : saldoTras(k - 1)) * tasa30
    const capitalCuota = capitalDe(k)
    return { capital: capitalCuota, interes, cuota: capitalCuota + interes, saldo: saldoTras(k) }
  })
}

export type EstadoCuota = 'pagada' | 'solo_interes' | 'impaga'

export interface CuotaCobrada {
  numero: number
  dia: number
  pactada: number
  interes: number
  capital: number
  cobrado: number
  /** Capital adeudado después de esta cuota. */
  saldo: number
  estado: EstadoCuota
}

export interface DatosImpago {
  impago: Impago
  /** Número de la primera cuota que no se paga completa. */
  impagoDesde: number
}

export function cobrarCuotas(
  capital: number,
  tasa30: number,
  cronograma: CuotaPactada[],
  { impago, impagoDesde }: DatosImpago
): CuotaCobrada[] {
  let saldo = capital
  return cronograma.map((pactada, i) => {
    const numero = i + 1
    const enImpago = impago !== 'ninguno' && numero >= impagoDesde
    let interes = pactada.interes
    let devuelto = pactada.capital
    if (enImpago) {
      interes = impago === 'solo_interes' ? saldo * tasa30 : 0
      devuelto = 0
    } else {
      saldo = pactada.saldo
    }
    const estado: EstadoCuota = !enImpago
      ? 'pagada'
      : impago === 'solo_interes'
        ? 'solo_interes'
        : 'impaga'
    return {
      numero,
      dia: numero * 30,
      pactada: pactada.cuota,
      interes,
      capital: devuelto,
      cobrado: interes + devuelto,
      saldo,
      estado,
    }
  })
}
