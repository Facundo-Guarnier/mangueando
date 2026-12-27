import { factorUva, revisarSupuestos, type Supuestos } from './supuestos'
import {
  DIAS_ANIO,
  DIAS_MES,
  factorAcumulado,
  tasa30ATea,
  tasa30ATna,
  tnaAFactorDiario,
  tnaATasa30,
} from './tasas'
import { exigir, revisarNumero, type Problema } from './validacion'

/** Fórmulas y casos: `docs/calculos.md`, «Cuota o efectivo». */

export const ALTERNATIVAS_COMPRA = ['cuenta', 'plazo_fijo', 'uva', 'dolar', 'prestamo'] as const
export type AlternativaCompra = (typeof ALTERNATIVAS_COMPRA)[number]
export type LugarDeLaPlata = AlternativaCompra | 'quieta'

export interface EntradaCompra {
  /** Lo que cobran hoy, con el descuento incluido. */
  contado: number
  cuotas: number
  importeCuota: number
  /** Días hasta la primera cuota; 0 = hoy. */
  diasPrimera: number
}

export const LIMITES_COMPRA = {
  contado: { min: 0.01, max: 1e12 },
  cuotas: { min: 1, max: 120, entero: true },
  importeCuota: { min: 0.01, max: 1e12 },
  diasPrimera: { min: 0, max: 365, entero: true },
} as const

export const revisarCompra = (e: EntradaCompra): Problema[] =>
  (Object.keys(LIMITES_COMPRA) as (keyof typeof LIMITES_COMPRA)[]).flatMap((c) =>
    revisarNumero(c, e[c], LIMITES_COMPRA[c])
  )

/** Sin redondear: así la suma de las cuotas da el total. */
export const importeDesdeTotal = (total: number, cuotas: number): number => total / cuotas

const diasDePago = (e: EntradaCompra): number[] =>
  Array.from({ length: e.cuotas }, (_, i) => e.diasPrimera + DIAS_MES * i)

/** TEA desde la que solo se informa «más de 1.000%». */
export const TEA_MAXIMA = 10

export type TasaImplicita =
  | { estado: 'hay' | 'negativa'; tasa30: number; tna: number; tea: number }
  | { estado: 'fuera_de_rango' }
  /** `pago_unico`: es un solo pago hoy. `primer_pago_cubre`: lo que se paga hoy ya llega al contado. */
  | { estado: 'sin_tasa'; motivo: 'pago_unico' | 'primer_pago_cubre' }

/** La tasa cada 30 días que iguala las cuotas con el contado. */
export function calcularTasaImplicita(e: EntradaCompra): TasaImplicita {
  exigir(revisarCompra(e))
  const { contado, cuotas, importeCuota, diasPrimera } = e
  if (diasPrimera === 0 && cuotas === 1) return { estado: 'sin_tasa', motivo: 'pago_unico' }
  if (diasPrimera === 0 && contado <= importeCuota)
    return { estado: 'sin_tasa', motivo: 'primer_pago_cubre' }

  const con = (estado: 'hay' | 'negativa', tasa30: number): TasaImplicita => ({
    estado,
    tasa30,
    tna: tasa30ATna(tasa30),
    tea: tasa30ATea(tasa30),
  })
  const total = cuotas * importeCuota
  if (Math.abs(total - contado) <= contado * 1e-12) return con('hay', 0)

  // Se busca `u = ln(1 + i)`: la suma siempre baja cuando sube `u`, y así `i` no puede pasar de −1.
  const dias = diasDePago(e)
  const valorHoy = (u: number) =>
    dias.reduce((a, t) => a + importeCuota * Math.exp((-u * t) / DIAS_MES), 0)
  let bajo: number
  let alto: number
  if (total < contado) {
    alto = 0
    bajo = -1
    while (valorHoy(bajo) < contado) bajo *= 2
  } else {
    bajo = 0
    alto = (Math.log1p(TEA_MAXIMA) * DIAS_MES) / DIAS_ANIO
    if (valorHoy(alto) > contado) return { estado: 'fuera_de_rango' }
  }
  for (let i = 0; i < 100; i++) {
    const medio = (bajo + alto) / 2
    if (valorHoy(medio) > contado) bajo = medio
    else alto = medio
  }
  return con(total < contado ? 'negativa' : 'hay', Math.expm1((bajo + alto) / 2))
}

/** Un instrumento que solo devuelve la plata cada `plazo` días, multiplicada por `factor`. */
interface Colocacion {
  plazo: number
  factor: number
}

function colocacionDe(lugar: LugarDeLaPlata, s: Supuestos): Colocacion | null {
  if (lugar === 'plazo_fijo') return { plazo: DIAS_MES, factor: 1 + tnaATasa30(s.plazoFijoTna) }
  if (lugar === 'prestamo') return { plazo: DIAS_MES, factor: 1 + tnaATasa30(s.prestamoTna) }
  if (lugar === 'uva') return { plazo: s.uvaPlazo, factor: factorUva(s, s.uvaPlazo) }
  return null
}

/**
 * Cuánto hay que apartar hoy para pagar todas las cuotas si la plata queda en `lugar`.
 *
 * Los días que no completan un plazo van primero, en la cuenta. Se retrocede día por día porque con tope de saldo el interés
 * depende de cuánto hay en la cuenta, y un factor de descuento no alcanza.
 */
export function calcularPlataNecesaria(
  e: EntradaCompra,
  s: Supuestos,
  lugar: LugarDeLaPlata
): number {
  exigir([...revisarCompra(e), ...revisarSupuestos(s)])
  const dias = diasDePago(e)
  if (lugar === 'quieta') return e.cuotas * e.importeCuota
  if (lugar === 'dolar')
    return dias.reduce((a, t) => a + e.importeCuota / factorAcumulado(s.dolarVariacion, t), 0)

  const colocacion = colocacionDe(lugar, s)
  /** Lo que tiene que salir de la cuenta en cada día. */
  const salidas = new Map<number, number>()
  for (const t of dias) {
    const enCuenta = colocacion ? t % colocacion.plazo : t
    const monto = colocacion
      ? e.importeCuota / colocacion.factor ** Math.floor(t / colocacion.plazo)
      : e.importeCuota
    salidas.set(enCuenta, (salidas.get(enCuenta) ?? 0) + monto)
  }

  const g = tnaAFactorDiario(s.cuentaTna)
  const tope = s.cuentaTope ?? Infinity
  let necesaria = 0
  for (let dia = Math.max(...salidas.keys()); dia >= 0; dia--) {
    necesaria += salidas.get(dia) ?? 0
    if (dia > 0) necesaria = necesaria <= tope * g ? necesaria / g : necesaria - tope * (g - 1)
  }
  return necesaria
}

export type Conviene = 'cuotas' | 'contado' | 'igual'

export interface Comparacion {
  necesaria: number
  conviene: Conviene
  /** En pesos de hoy, siempre positiva. */
  diferencia: number
}

function comparar(contado: number, necesaria: number): Comparacion {
  const diferencia = Math.abs(contado - necesaria)
  const conviene = diferencia < 0.01 ? 'igual' : necesaria < contado ? 'cuotas' : 'contado'
  return { necesaria, conviene, diferencia }
}

export interface ResultadoAlternativa extends Comparacion {
  lugar: LugarDeLaPlata
  /** La tasa que rinde ese lugar para estos pagos: comparable con la implícita. */
  equivalente: TasaImplicita
}

export interface ResultadoCompra {
  total: number
  implicita: TasaImplicita
  /** Las activas y «quieta», de la que exige apartar menos a la que más. */
  alternativas: ResultadoAlternativa[]
  /** Define el veredicto. */
  mejor: ResultadoAlternativa
  contraInflacion: Comparacion
  /** La mejor alternativa y la inflación llevan a conclusiones opuestas. */
  seContradicen: boolean
  /** Inflación cada 30 días desde la que las cuotas le ganan; `null` si no hay tasa. */
  inflacionDeEquilibrio: number | null
  /** Descuento sobre el total en cuotas desde el que conviene el contado. */
  descuentoMinimo: number
}

export function evaluarCompra(
  e: EntradaCompra,
  s: Supuestos,
  activas: readonly AlternativaCompra[]
): ResultadoCompra {
  exigir([...revisarCompra(e), ...revisarSupuestos(s)])
  const total = e.cuotas * e.importeCuota
  const implicita = calcularTasaImplicita(e)

  const lugares: LugarDeLaPlata[] = [
    ...ALTERNATIVAS_COMPRA.filter((a) => activas.includes(a)),
    'quieta',
  ]
  const alternativas = lugares
    .map((lugar) => {
      const necesaria = calcularPlataNecesaria(e, s, lugar)
      return {
        lugar,
        ...comparar(e.contado, necesaria),
        equivalente: calcularTasaImplicita({ ...e, contado: necesaria }),
      }
    })
    .sort((a, b) => a.necesaria - b.necesaria)
  const mejor = alternativas[0]

  const contraInflacion = comparar(
    e.contado,
    diasDePago(e).reduce((a, t) => a + e.importeCuota / factorAcumulado(s.inflacion, t), 0)
  )
  const opuestas = mejor.conviene !== 'igual' && contraInflacion.conviene !== 'igual'

  return {
    total,
    implicita,
    alternativas,
    mejor,
    contraInflacion,
    seContradicen: opuestas && mejor.conviene !== contraInflacion.conviene,
    inflacionDeEquilibrio: 'tasa30' in implicita ? implicita.tasa30 : null,
    descuentoMinimo: Math.max(0, 1 - mejor.necesaria / total),
  }
}
