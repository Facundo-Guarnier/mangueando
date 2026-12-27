import { createRequire } from 'node:module'
import { expect, it } from 'vitest'
import { IMPAGOS, SISTEMAS } from '@/motor/prestamo'
import {
  cuotasDelPrestamo,
  DESTINOS,
  SERIES,
  simular,
  type EntradaSimulador,
} from '@/motor/simulador'
import { PLAZOS_UVA, precioDolar, variacionUva, type Supuestos } from '@/motor/supuestos'
import { buscarTasaMinima } from '@/motor/tasa-minima'

interface Original {
  simulate(p: object): {
    series: number[][]
    contrib: number[]
    contribReal: number[]
    contribUsd: number[]
    owed: number
    rows: { paid: number; owed: number }[]
  }
  needRate(p: object, objetivo: number): number | null
}
const original = createRequire(import.meta.url)(
  '../../../referencia/simulador-inversion/src/calc.js'
) as Original

/** Azar con semilla fija (mulberry32): un fallo se repite siempre igual. */
function crearAzar(semilla: number) {
  let a = semilla
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const azar = crearAzar(20261226)
const entre = (min: number, max: number) => min + azar() * (max - min)
const elegir = <T>(xs: readonly T[]): T => xs[Math.floor(azar() * xs.length)]

function sortear(): [EntradaSimulador, Supuestos] {
  return [
    {
      capital: entre(1, 1e6),
      dias: Math.floor(entre(1, 420)),
      aporte: azar() < 0.5 ? 0 : entre(1, 1e4),
      aporteConInflacion: azar() < 0.5,
      plazoFijoAcumula: azar() < 0.5,
      sistema: elegir(SISTEMAS),
      destino: elegir(DESTINOS),
      impago: elegir(IMPAGOS),
      impagoDesde: Math.floor(entre(1, 16)),
      impagoRecupera: azar(),
    },
    {
      inflacion: entre(-0.05, 0.3),
      dolarPrecio: entre(1, 5000),
      dolarVariacion: entre(-0.1, 0.3),
      dolarInflacion: entre(0, 0.2),
      cuentaTna: entre(0, 2),
      cuentaTope: null,
      plazoFijoTna: entre(0, 2),
      uvaTna: entre(0, 0.2),
      uvaPlazo: elegir(PLAZOS_UVA),
      uvaVariacion: azar() < 0.5 ? null : entre(-0.05, 0.3),
      prestamoTna: azar() < 0.05 ? 0 : entre(0, 2),
    },
  ]
}

const traducir = (e: EntradaSimulador, s: Supuestos) => ({
  capital: e.capital,
  days: e.dias,
  infl: s.inflacion,
  ap: e.aporte,
  apInfl: e.aporteConInflacion,
  cuentaTna: s.cuentaTna,
  pfTna: s.plazoFijoTna,
  uvaTna: s.uvaTna,
  loanTna: s.prestamoTna,
  usd0: s.dolarPrecio,
  usd1: precioDolar(s, e.dias),
  usdInfl: s.dolarInflacion,
  uvaT: s.uvaPlazo,
  uvaM: variacionUva(s),
  cuotas: cuotasDelPrestamo(e.dias),
  pfAcc: e.plazoFijoAcumula,
  dest: e.destino === 'cuenta' ? 'cuenta' : 'plazo',
  ltype: { frances: 'fr', aleman: 'al', americano: 'am' }[e.sistema],
  imp: { ninguno: 'none', solo_interes: 'int', total: 'all' }[e.impago],
  impFrom: e.impagoDesde,
  impRec: e.impagoRecupera,
})

/** Mayor diferencia relativa entre dos series, respecto de lo puesto. */
const diferencia = (a: number[], b: number[], escala: number) =>
  a.length === b.length
    ? Math.max(...a.map((v, i) => Math.abs(v - b[i]) / Math.max(escala, Math.abs(v))))
    : Infinity

it('da lo mismo que el original en 3.000 configuraciones al azar', () => {
  for (let i = 0; i < 3000; i++) {
    const [e, s] = sortear()
    const nuevo = simular(e, s)
    const viejo = original.simulate(traducir(e, s))
    const caso = `caso ${i}: ${JSON.stringify([e, s])}`
    SERIES.forEach((id, n) => {
      let [a, b] = [nuevo.series[id], viejo.series[n]]
      if (id === 'dolar') {
        // El camino del precio cambió a propósito: sin aportes, los extremos coinciden.
        if (e.aporte > 0) return
        a = [a[0], a[e.dias]]
        b = [b[0], b[e.dias]]
      }
      expect(diferencia(a, b, e.capital), `${id}, ${caso}`).toBeLessThan(1e-9)
    })
    expect(diferencia(nuevo.puesto.nominal, viejo.contrib, e.capital), caso).toBeLessThan(1e-9)
    expect(diferencia(nuevo.puesto.real, viejo.contribReal, e.capital), caso).toBeLessThan(1e-9)
    if (e.aporte === 0)
      expect(
        diferencia(nuevo.puesto.dolar, viejo.contribUsd, e.capital / s.dolarPrecio),
        caso
      ).toBeLessThan(1e-9)
    expect(Math.abs(nuevo.adeudado - viejo.owed) / e.capital, caso).toBeLessThan(1e-9)
    expect(nuevo.cobros.length, caso).toBe(viejo.rows.length)
  }
})

it('la tasa mínima coincide con la del original en 300 configuraciones al azar', () => {
  let comparadas = 0
  for (let i = 0; i < 300; i++) {
    const [e, s] = sortear()
    const objetivo = simular(e, s).series.inflacion[e.dias]
    const nueva = buscarTasaMinima(e, s.inflacion, objetivo)
    const vieja = original.needRate(traducir(e, s), objetivo)
    const caso = `caso ${i}: ${JSON.stringify([e, s])}`
    // El original duplica el tope de búsqueda y corta al pasar 200: entre 128 y 200 responde que no hay tasa.
    if (nueva.estado === 'hay' && nueva.tna > 128) expect(vieja, caso).toBeNull()
    else if (nueva.estado === 'hay') {
      comparadas++
      expect(Math.abs(nueva.tna - (vieja ?? Infinity)) / (1 + nueva.tna), caso).toBeLessThan(1e-7)
    } else if (nueva.estado === 'cualquiera') expect(vieja, caso).toBe(0)
    else expect(vieja, caso).toBeNull()
  }
  expect(comparadas).toBeGreaterThan(100)
})
