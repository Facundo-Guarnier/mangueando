import {
  armarCronograma,
  cobrarCuotas,
  IMPAGOS,
  SISTEMAS,
  type CuotaCobrada,
  type CuotaPactada,
  type Impago,
  type SistemaPrestamo,
} from './prestamo'
import { factorUva, precioDolar, revisarSupuestos, type Supuestos } from './supuestos'
import {
  DIAS_MES,
  factorAcumulado,
  factorAcumuladoAnual,
  tnaAFactorDiario,
  tnaATasa30,
} from './tasas'
import { EntradaInvalida, exigir, revisarNumero, type Problema } from './validacion'

export const SERIES = [
  'cuenta',
  'plazo_fijo',
  'uva',
  'dolar',
  'prestamo_reinvertido',
  'prestamo_quieto',
  'inflacion',
] as const
export type SerieId = (typeof SERIES)[number]

export const DESTINOS = ['cuenta', 'plazo_fijo'] as const
export type DestinoCuotas = (typeof DESTINOS)[number]

export interface EntradaSimulador {
  capital: number
  dias: number
  /** Cada 30 días. */
  aporte: number
  aporteConInflacion: boolean
  /** El interés del plazo fijo se suma al capital (`true`) o se aparta (`false`). */
  plazoFijoAcumula: boolean
  sistema: SistemaPrestamo
  /** A dónde va cada cuota cobrada en el préstamo reinvertido. */
  destino: DestinoCuotas
  impago: Impago
  impagoDesde: number
  /** Parte del capital impago que se espera recuperar, de 0 a 1. */
  impagoRecupera: number
}

export const LIMITES_SIMULADOR = {
  capital: { min: 0, max: 1e12 },
  dias: { min: 1, max: 3650, entero: true },
  aporte: { min: 0, max: 1e12 },
  impagoDesde: { min: 1, max: 1000, entero: true },
  impagoRecupera: { min: 0, max: 1 },
} as const

export function revisarSimulador(e: EntradaSimulador): Problema[] {
  const problemas = (Object.keys(LIMITES_SIMULADOR) as (keyof typeof LIMITES_SIMULADOR)[]).flatMap(
    (c) => revisarNumero(c, e[c], LIMITES_SIMULADOR[c])
  )
  if (!SISTEMAS.includes(e.sistema)) problemas.push({ campo: 'sistema', motivo: 'no_permitido' })
  if (!DESTINOS.includes(e.destino)) problemas.push({ campo: 'destino', motivo: 'no_permitido' })
  if (!IMPAGOS.includes(e.impago)) problemas.push({ campo: 'impago', motivo: 'no_permitido' })
  return problemas
}

/** El préstamo dura toda la simulación, con una cuota cada 30 días. */
export const cuotasDelPrestamo = (dias: number): number => Math.max(1, Math.floor(dias / DIAS_MES))

export interface Simulacion {
  dias: number
  /** Valor de cada alternativa por día, en pesos nominales. El índice es el día. */
  series: Record<SerieId, number[]>
  /** Lo puesto hasta cada día: nominal, en pesos de hoy y en dólares de hoy. */
  puesto: { nominal: number[]; real: number[]; dolar: number[] }
  cronograma: CuotaPactada[]
  /** Solo las cuotas que vencen dentro de la simulación. */
  cobros: CuotaCobrada[]
  /** Capital que sigue sin devolver al final. */
  adeudado: number
  hayImpago: boolean
  /** Dólares comprados en total. */
  dolares: number
}

export function aporteDelDia(e: EntradaSimulador, inflacion: number, dia: number): number {
  if (e.aporte <= 0 || dia === 0 || dia % DIAS_MES !== 0) return 0
  return e.aporteConInflacion ? e.aporte * factorAcumulado(inflacion, dia) : e.aporte
}

/** Plata colocada cada 30 días a `tasa30`; el interés se suma al capital o se aparta. */
function crearPlazoFijo(capital: number, tasa30: number, acumula: boolean) {
  let invertido = capital
  let apartado = 0
  return {
    pagarInteres() {
      const interes = invertido * tasa30
      if (acumula) invertido += interes
      else apartado += interes
    },
    sumar(monto: number) {
      invertido += monto
    },
    /** Con la parte ya ganada del próximo pago. */
    valor: (fraccion: number) => invertido + apartado + invertido * tasa30 * fraccion,
  }
}

export function simular(e: EntradaSimulador, s: Supuestos): Simulacion {
  exigir([...revisarSimulador(e), ...revisarSupuestos(s)])

  const { capital, dias } = e
  const factorCuenta = tnaAFactorDiario(s.cuentaTna)
  const tasaPlazoFijo = tnaATasa30(s.plazoFijoTna)
  const tasaPrestamo = tnaATasa30(s.prestamoTna)
  const inflacionDiaria = factorAcumulado(s.inflacion, 1)

  const cuotas = cuotasDelPrestamo(dias)
  const cronograma = armarCronograma(capital, tasaPrestamo, cuotas, e.sistema)
  const cobros = cobrarCuotas(capital, tasaPrestamo, cronograma, e).filter((c) => c.dia <= dias)

  const series = Object.fromEntries(SERIES.map((id) => [id, [capital]])) as Record<
    SerieId,
    number[]
  >
  const puesto = { nominal: [capital], real: [capital], dolar: [capital / s.dolarPrecio] }

  let cuenta = capital
  const plazoFijo = crearPlazoFijo(capital, tasaPlazoFijo, e.plazoFijoAcumula)

  const factoresUva = Array.from({ length: s.uvaPlazo + 1 }, (_, d) => factorUva(s, d))
  const colocacionesUva = [{ desde: 0, base: capital }]

  let dolares = capital / s.dolarPrecio
  let paraNoPerder = capital

  let saldoPrestamo = capital
  let hayImpago = false
  let cobradas = 0
  let cobradoQuieto = 0
  let reinvertidoCuenta = 0
  const reinvertidoPlazoFijo = crearPlazoFijo(0, tasaPlazoFijo, e.plazoFijoAcumula)
  const vaACuenta = e.destino === 'cuenta'
  const reinvertir = (monto: number) => {
    if (vaACuenta) reinvertidoCuenta += monto
    else reinvertidoPlazoFijo.sumar(monto)
  }

  let nominal = capital
  let real = capital
  let enDolares = capital / s.dolarPrecio

  for (let dia = 1; dia <= dias; dia++) {
    const cierraPeriodo = dia % DIAS_MES === 0
    const fraccion = (dia % DIAS_MES) / DIAS_MES
    const aporte = aporteDelDia(e, s.inflacion, dia)
    const precio = precioDolar(s, dia)

    cuenta = cuenta * factorCuenta + aporte
    series.cuenta.push(cuenta)

    if (cierraPeriodo) plazoFijo.pagarInteres()
    plazoFijo.sumar(aporte)
    series.plazo_fijo.push(plazoFijo.valor(fraccion))

    let uva = 0
    for (const c of colocacionesUva) {
      const valor = c.base * factoresUva[dia - c.desde]
      if (dia - c.desde === s.uvaPlazo) {
        c.base = valor
        c.desde = dia
      }
      uva += valor
    }
    if (aporte > 0) {
      colocacionesUva.push({ desde: dia, base: aporte })
      uva += aporte
    }
    series.uva.push(uva)

    dolares += aporte / precio
    series.dolar.push(dolares * precio)

    // Préstamo: primero rinde lo ya reinvertido y después entra la cuota del día.
    reinvertidoCuenta *= factorCuenta
    if (cierraPeriodo) {
      reinvertidoPlazoFijo.pagarInteres()
      const cobro = cobros[cobradas]
      if (cobro) {
        cobradas++
        saldoPrestamo = cobro.saldo
        if (cobro.estado !== 'pagada') hayImpago = true
        cobradoQuieto += cobro.cobrado
        reinvertir(cobro.cobrado)
      }
    }
    cobradoQuieto += aporte
    reinvertir(aporte)
    const deuda = hayImpago ? saldoPrestamo * e.impagoRecupera : saldoPrestamo
    // Interés ganado de la próxima cuota, si el deudor todavía paga interés.
    const pagaProxima =
      cobradas < cuotas && !(e.impago === 'total' && cobradas + 1 >= e.impagoDesde)
    const devengado = pagaProxima ? saldoPrestamo * tasaPrestamo * fraccion : 0
    series.prestamo_quieto.push(deuda + devengado + cobradoQuieto)
    series.prestamo_reinvertido.push(
      deuda + devengado + reinvertidoCuenta + reinvertidoPlazoFijo.valor(fraccion)
    )

    paraNoPerder = paraNoPerder * inflacionDiaria + aporte
    series.inflacion.push(paraNoPerder)

    nominal += aporte
    real += aporte / factorAcumulado(s.inflacion, dia)
    enDolares += aporte / precio / factorAcumuladoAnual(s.dolarInflacion, dia)
    puesto.nominal.push(nominal)
    puesto.real.push(real)
    puesto.dolar.push(enDolares)
  }

  if (SERIES.some((id) => !Number.isFinite(series[id][dias])))
    throw new EntradaInvalida([{ campo: 'dias', motivo: 'desborde' }])

  return { dias, series, puesto, cronograma, cobros, adeudado: saldoPrestamo, hayImpago, dolares }
}
