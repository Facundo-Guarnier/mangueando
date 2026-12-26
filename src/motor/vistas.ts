import { SERIES, type EntradaSimulador, type SerieId, type Simulacion } from './simulador'
import { factorUva, precioDolar, type Supuestos } from './supuestos'
import { DIAS_MES, factorAcumulado, factorAcumuladoAnual } from './tasas'

export const VISTAS = ['nominal', 'real', 'dolar'] as const
/** Pesos nominales, pesos de hoy o dólares de hoy. */
export type Vista = (typeof VISTAS)[number]

export const ALTERNATIVAS_SIMULADOR = SERIES.filter((id) => id !== 'inflacion')

/** Divide un valor nominal del día `dia` para llevarlo a la vista. */
function divisor(vista: Vista, s: Supuestos, dia: number): number {
  if (vista === 'real') return factorAcumulado(s.inflacion, dia)
  if (vista === 'dolar') return precioDolar(s, dia) * factorAcumuladoAnual(s.dolarInflacion, dia)
  return 1
}

export interface SimulacionVista {
  series: Record<SerieId, number[]>
  puesto: number[]
}

export function verSimulacion(sim: Simulacion, s: Supuestos, vista: Vista): SimulacionVista {
  if (vista === 'nominal') return { series: sim.series, puesto: sim.puesto.nominal }
  const divisores = sim.puesto.nominal.map((_, dia) => divisor(vista, s, dia))
  const series = Object.fromEntries(
    SERIES.map((id) => [id, sim.series[id].map((v, dia) => v / divisores[dia])])
  ) as Record<SerieId, number[]>
  return { series, puesto: sim.puesto[vista] }
}

export interface ResultadoFinal {
  id: SerieId
  valor: number
  ganancia: number
  /** Sobre lo puesto; 0 si no se puso nada. */
  gananciaRelativa: number
}

export function resumirFinales(v: SimulacionVista): ResultadoFinal[] {
  const puesto = v.puesto[v.puesto.length - 1]
  return ALTERNATIVAS_SIMULADOR.map((id) => {
    const valor = v.series[id][v.series[id].length - 1]
    const ganancia = valor - puesto
    return { id, valor, ganancia, gananciaRelativa: puesto > 0 ? ganancia / puesto : 0 }
  })
}

/** La que termina más arriba entre las visibles, o `null` si no hay una sola (empate a menos de medio centavo). */
export function elegirMayor(
  finales: ResultadoFinal[],
  visibles: readonly SerieId[],
  vista: Vista
): SerieId | null {
  const candidatos = finales.filter((f) => visibles.includes(f.id))
  if (candidatos.length === 0) return null
  const maximo = Math.max(...candidatos.map((f) => f.valor))
  const tolerancia = vista === 'dolar' ? Math.abs(maximo) * 1e-5 : 0.005
  const arriba = candidatos.filter((f) => Math.abs(f.valor - maximo) < tolerancia)
  return arriba.length === 1 ? arriba[0].id : null
}

/** Días que quedan hasta el vencimiento en curso al final: 0 si la duración no corta ningún plazo. */
export function diasSinVencer(dias: number, plazo: number): number {
  const resto = dias % plazo
  return resto === 0 ? 0 : plazo - resto
}

export type PlazoCortado = { id: 'plazo_fijo' | 'uva'; faltan: number }

/** Alternativas cuyo valor final incluye interés que todavía no se puede cobrar. */
export function buscarPlazosCortados(e: EntradaSimulador, s: Supuestos): PlazoCortado[] {
  const cortados: PlazoCortado[] = [
    { id: 'plazo_fijo', faltan: diasSinVencer(e.dias, DIAS_MES) },
    { id: 'uva', faltan: diasSinVencer(e.dias, s.uvaPlazo) },
  ]
  // Cada aporte abre un UVA en un múltiplo de 30: con aportes, alguno queda sin vencer salvo que todos cierren justo.
  if (e.aporte > 0 && cortados[1].faltan === 0 && e.dias >= DIAS_MES) {
    const ultimoAporte = Math.floor((e.dias - 1) / DIAS_MES) * DIAS_MES
    if (ultimoAporte > 0) cortados[1].faltan = diasSinVencer(e.dias - ultimoAporte, s.uvaPlazo)
  }
  return cortados.filter((c) => c.faltan > 0)
}

export interface ResumenDolar {
  comprados: number
  precioFinal: number
  variacion: number
  /** Cuánto gana o pierde contra la inflación en pesos. */
  resultadoReal: number
  /** Precio final con el que empata con la inflación. */
  precioDeEmpate: number
  poderDeCompra: number
}

export function resumirDolar(capital: number, dias: number, s: Supuestos): ResumenDolar {
  const variacion = factorAcumulado(s.dolarVariacion, dias)
  const inflacion = factorAcumulado(s.inflacion, dias)
  return {
    comprados: capital / s.dolarPrecio,
    precioFinal: precioDolar(s, dias),
    variacion: variacion - 1,
    resultadoReal: variacion / inflacion - 1,
    precioDeEmpate: s.dolarPrecio * inflacion,
    poderDeCompra: 1 / factorAcumuladoAnual(s.dolarInflacion, dias) - 1,
  }
}

export const rendimientoUvaPorPlazo = (s: Supuestos): number => factorUva(s, s.uvaPlazo) - 1

export interface TotalesPrestamo {
  pactado: number
  interes: number
  capital: number
  cobrado: number
  /** Lo que se pierde de lo adeudado, si hay impago. */
  perdida: number
}

export function totalizarPrestamo(sim: Simulacion, e: EntradaSimulador): TotalesPrestamo {
  const sumar = (f: (c: Simulacion['cobros'][number]) => number) =>
    sim.cobros.reduce((a, c) => a + f(c), 0)
  return {
    pactado: sumar((c) => c.pactada),
    interes: sumar((c) => c.interes),
    capital: sumar((c) => c.capital),
    cobrado: sumar((c) => c.cobrado),
    perdida: sim.hayImpago ? sim.adeudado * (1 - e.impagoRecupera) : 0,
  }
}

export type Medida = 'capital' | 'ganancia'
export type PuntoCurva = { dia: number } & Record<SerieId, number>

/**
 * Los puntos que se dibujan: uno cada tantos días para no pasar `maximo`, y siempre el último. Con más puntos que píxeles
 * el gráfico se ve igual y tarda más.
 */
export function armarCurvas(v: SimulacionVista, medida: Medida, maximo = 180): PuntoCurva[] {
  const ultimo = v.puesto.length - 1
  const paso = Math.max(1, Math.ceil(ultimo / maximo))
  const dias = Array.from({ length: Math.floor(ultimo / paso) + 1 }, (_, i) => i * paso)
  if (dias[dias.length - 1] !== ultimo) dias.push(ultimo)
  return dias.map((dia) => {
    const base = medida === 'ganancia' ? v.puesto[dia] : 0
    const valores = Object.fromEntries(SERIES.map((id) => [id, v.series[id][dia] - base]))
    return { dia, ...(valores as Record<SerieId, number>) }
  })
}
