import { describe, expect, it } from 'vitest'
import { armarCronograma, SISTEMAS } from '@/motor/prestamo'
import { SERIES, simular, type EntradaSimulador, type SerieId } from '@/motor/simulador'
import { precioDolar, type Supuestos } from '@/motor/supuestos'
import { buscarTasaMinima, TNA_MAXIMA_BUSCADA } from '@/motor/tasa-minima'
import { EntradaInvalida } from '@/motor/validacion'
import { ent, sup } from './configuracion'

const CUENTA_DIA = 1 + 0.2 / 365
const PF = (0.27 * 30) / 365
const PRESTAMO = (0.36 * 30) / 365
const CUOTA = (100 * PRESTAMO) / (1 - (1 + PRESTAMO) ** -3)

const correr = (e: Partial<EntradaSimulador> = {}, s: Partial<Supuestos> = {}) =>
  simular(ent(e), sup(s))
const final = (r: ReturnType<typeof simular>, id: SerieId) => r.series[id][r.dias]

describe('las 17 pruebas del simulador original', () => {
  it('todas las series arrancan en el capital y no tienen valores rotos', () => {
    const casos: Partial<EntradaSimulador>[] = [
      {},
      { aporte: 10 },
      { impago: 'solo_interes' },
      { impago: 'total', impagoDesde: 1 },
      { dias: 365 },
      { dias: 17 },
      { destino: 'plazo_fijo', plazoFijoAcumula: false },
    ]
    for (const caso of casos) {
      const r = correr(caso)
      for (const id of SERIES) {
        expect(r.series[id]).toHaveLength(ent(caso).dias + 1)
        expect(r.series[id][0]).toBe(100)
        expect(r.series[id].every(Number.isFinite)).toBe(true)
      }
    }
  })

  it('cuenta remunerada: interés diario compuesto', () => {
    expect(final(correr(), 'cuenta')).toBeCloseTo(100 * CUENTA_DIA ** 90, 8)
  })

  it('plazo fijo acumulado y no acumulado', () => {
    expect(final(correr(), 'plazo_fijo')).toBeCloseTo(100 * (1 + PF) ** 3, 8)
    expect(final(correr({ plazoFijoAcumula: false }), 'plazo_fijo')).toBeCloseTo(
      100 * (1 + 3 * PF),
      8
    )
  })

  it('plazo fijo: devengado entre pagos, sin saltos y sin bajar', () => {
    const serie = correr().series.plazo_fijo
    expect(serie[15]).toBeCloseTo(100 * (1 + PF * 0.5), 8)
    expect(serie[30]).toBeCloseTo(100 * (1 + PF), 8)
    expect(serie[45]).toBeCloseTo(100 * (1 + PF) * (1 + PF * 0.5), 8)
    for (let d = 1; d <= 90; d++) {
      expect(serie[d] - serie[d - 1]).toBeGreaterThanOrEqual(0)
      expect(serie[d] - serie[d - 1]).toBeLessThan(0.2)
    }
  })

  it('plazo fijo UVA: al vencimiento y con renovación', () => {
    const g = 1.02 ** 3 * (1 + (0.01 * 90) / 365)
    expect(final(correr(), 'uva')).toBeCloseTo(100 * g, 8)
    expect(final(correr({ dias: 180 }), 'uva')).toBeCloseTo(100 * g * g, 8)
  })

  // Reescrita: el original iba en línea recta hasta un precio final [D4].
  it('dólar: sube la misma proporción cada 30 días', () => {
    const r = correr({}, { dolarVariacion: 0.03 })
    expect(r.series.dolar[45]).toBeCloseTo(100 * 1.03 ** 1.5, 8)
    expect(final(r, 'dolar')).toBeCloseTo(100 * 1.03 ** 3, 8)
    expect(r.dolares).toBeCloseTo(100 / 1450, 12)
  })

  it('inflación: lo necesario para no perder', () => {
    expect(final(correr(), 'inflacion')).toBeCloseTo(100 * 1.02 ** 3, 8)
  })

  it('cronogramas: francés, alemán y americano devuelven todo el capital', () => {
    const [fr, al, am] = SISTEMAS.map((s) => armarCronograma(100, PRESTAMO, 3, s))
    for (const c of fr) expect(c.cuota).toBeCloseTo(CUOTA, 8)
    for (const c of al) expect(c.capital).toBeCloseTo(100 / 3, 8)
    expect(al[0].interes).toBeCloseTo(100 * PRESTAMO, 8)
    expect(al[2].interes).toBeCloseTo((100 / 3) * PRESTAMO, 8)
    expect(am[0].cuota).toBeCloseTo(100 * PRESTAMO, 8)
    expect(am[2].cuota).toBeCloseTo(100 + 100 * PRESTAMO, 8)
    for (const c of [fr, al, am]) {
      expect(c.reduce((a, x) => a + x.capital, 0)).toBeCloseTo(100, 8)
      expect(c[2].saldo).toBe(0)
    }
    expect(armarCronograma(100, 0, 4, 'frances')[0].cuota).toBeCloseTo(25, 8)
  })

  it('préstamo sin reinvertir: termina en la suma de las cuotas', () => {
    for (const sistema of SISTEMAS) {
      const suma = armarCronograma(100, PRESTAMO, 3, sistema).reduce((a, c) => a + c.cuota, 0)
      expect(final(correr({ sistema }), 'prestamo_quieto')).toBeCloseTo(suma, 8)
    }
  })

  it('préstamo reinvertido en cuenta: cada cuota rinde desde que se cobra', () => {
    expect(final(correr(), 'prestamo_reinvertido')).toBeCloseTo(
      CUOTA * (CUENTA_DIA ** 60 + CUENTA_DIA ** 30 + 1),
      8
    )
  })

  it('préstamo reinvertido en plazo fijo acumulado', () => {
    const f = 1 + PF
    expect(final(correr({ destino: 'plazo_fijo' }), 'prestamo_reinvertido')).toBeCloseTo(
      CUOTA * (f * f + f + 1),
      8
    )
  })

  it('préstamo: devengado entre cuotas, sin saltos', () => {
    const serie = correr().series.prestamo_quieto
    expect(serie[15]).toBeCloseTo(100 * (1 + PRESTAMO * 0.5), 8)
    for (let d = 1; d <= 90; d++) expect(Math.abs(serie[d] - serie[d - 1])).toBeLessThan(0.2)
  })

  it('impago «solo interés»: el capital queda adeudado y vale lo que se recupera', () => {
    const adeudado = 100 - (CUOTA - 100 * PRESTAMO)
    const nada = correr({ impago: 'solo_interes', impagoRecupera: 0 })
    expect(nada.adeudado).toBeCloseTo(adeudado, 8)
    expect(nada.cobros.map((c) => c.estado)).toEqual(['pagada', 'solo_interes', 'solo_interes'])
    expect(final(nada, 'prestamo_quieto')).toBeCloseTo(CUOTA + 2 * adeudado * PRESTAMO, 8)
    const todo = correr({ impago: 'solo_interes', impagoRecupera: 1 })
    expect(final(todo, 'prestamo_quieto')).toBeCloseTo(
      CUOTA + 2 * adeudado * PRESTAMO + adeudado,
      8
    )
  })

  it('impago total desde la primera cuota: no se cobra nada y ninguna tasa alcanza', () => {
    const e = { impago: 'total', impagoDesde: 1 } as const
    expect(final(correr(e), 'prestamo_quieto')).toBe(0)
    expect(buscarTasaMinima(ent(e), 0.02, 100)).toEqual({ estado: 'ninguna' })
  })

  it('aportes: se suman cada 30 días en todas las alternativas', () => {
    const r = correr({ aporte: 10 }, { dolarVariacion: 0.03 })
    expect(r.puesto.nominal[90]).toBeCloseTo(130, 8)
    expect(final(r, 'cuenta')).toBeCloseTo(
      100 * CUENTA_DIA ** 90 + 10 * (CUENTA_DIA ** 60 + CUENTA_DIA ** 30 + 1),
      8
    )
    expect(final(r, 'dolar')).toBeCloseTo(100 * 1.03 ** 3 + 10 * (1.03 ** 2 + 1.03 + 1), 8)
    const conInflacion = correr({ aporte: 10, aporteConInflacion: true })
    expect(conInflacion.puesto.nominal[90]).toBeCloseTo(
      100 + 10 * (1.02 + 1.02 ** 2 + 1.02 ** 3),
      8
    )
  })

  it('tasa mínima sin reinvertir: con esa tasa se llega justo al objetivo', () => {
    const r = correr()
    for (const id of ['inflacion', 'cuenta', 'plazo_fijo', 'uva', 'dolar'] as const) {
      const minima = buscarTasaMinima(ent(), 0.02, final(r, id))
      if (minima.estado !== 'hay') throw new Error(`${id}: ${minima.estado}`)
      expect(final(correr({}, { prestamoTna: minima.tna }), 'prestamo_quieto')).toBeCloseTo(
        final(r, id),
        8
      )
    }
    expect(buscarTasaMinima(ent(), 0.02, 100)).toEqual({ estado: 'cualquiera' })
  })

  it('con la duración en múltiplos de 30 no queda nada devengado sin cobrar', () => {
    expect(final(correr({ dias: 180 }), 'plazo_fijo')).toBeCloseTo(100 * (1 + PF) ** 6, 8)
  })
})

it('los 7 valores de referencia de docs/calculos.md', () => {
  const r = correr()
  const redondeado = SERIES.map((id) => final(r, id).toFixed(2))
  expect(redondeado).toEqual(['105.05', '106.81', '106.38', '105.52', '107.74', '105.98', '106.12'])
})

it('el precio del dólar en un día no depende de cuánto dure la simulación', () => {
  const corta = correr({ dias: 60 })
  const larga = correr({ dias: 720 })
  expect(larga.series.dolar.slice(0, 61)).toEqual(corta.series.dolar)
  expect(precioDolar(sup(), 90)).toBeCloseTo(1530, 8)
})

describe('casos que el original no resolvía bien', () => {
  it('el cronograma francés se sostiene con tasas y plazos extremos', () => {
    for (const [tna, n] of [
      [4, 121],
      [50, 121],
      [1000, 121],
      [1e-12, 121],
    ]) {
      const r = (tna * 30) / 365
      const c = armarCronograma(100, r, n, 'frances')
      expect(c.reduce((a, x) => a + x.capital, 0)).toBeCloseTo(100, 6)
      for (let k = 1; k <= n; k++) {
        const previo = k === 1 ? 100 : c[k - 2].saldo
        // Lo que se debía, más el interés, es la cuota más lo que queda.
        const antes = previo * (1 + r)
        expect(Math.abs(antes - c[k - 1].cuota - c[k - 1].saldo) / antes).toBeLessThan(1e-9)
        expect(c[k - 1].cuota / c[0].cuota).toBeCloseTo(1, 9)
      }
    }
  })

  it('distingue una tasa que no existe de una que pasa el tope de búsqueda', () => {
    // Una cuota: el final vale 100 × (1 + r), así que la tasa que hace falta es objetivo ÷ 100 − 1.
    const tnaDe = (objetivo: number) => ((objetivo / 100 - 1) * 365) / 30
    const alcanzable = 100 * (1 + ((TNA_MAXIMA_BUSCADA - 1) * 30) / 365)
    const minima = buscarTasaMinima(ent({ dias: 30 }), 0, alcanzable)
    expect(minima.estado === 'hay' && minima.tna).toBeCloseTo(tnaDe(alcanzable), 6)
    const pasado = 100 * (1 + ((TNA_MAXIMA_BUSCADA + 1) * 30) / 365)
    expect(buscarTasaMinima(ent({ dias: 30 }), 0, pasado)).toEqual({ estado: 'fuera_de_rango' })
  })

  it('un dato que falta da un error que lo nombra, no un resultado', () => {
    const problemas = (f: () => unknown) => {
      try {
        f()
      } catch (e) {
        if (e instanceof EntradaInvalida) return e.problemas.map((p) => `${p.campo}:${p.motivo}`)
        throw e
      }
      return []
    }
    expect(problemas(() => correr({ capital: NaN }))).toEqual(['capital:falta'])
    expect(problemas(() => correr({ dias: 90.5 }))).toEqual(['dias:entero'])
    expect(problemas(() => correr({ dias: 3651 }, { cuentaTna: -0.1 }))).toEqual([
      'dias:mayor',
      'cuentaTna:menor',
    ])
    expect(problemas(() => correr({ dias: 3650 }, { cuentaTna: 1000 }))).toEqual(['dias:desborde'])
  })
})
