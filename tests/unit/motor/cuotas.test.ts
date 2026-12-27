import { describe, expect, it } from 'vitest'
import {
  calcularPlataNecesaria,
  calcularTasaImplicita,
  evaluarCompra,
  importeDesdeTotal,
  type EntradaCompra,
} from '@/motor/cuotas'
import { EntradaInvalida } from '@/motor/validacion'
import { sup } from './configuracion'

const compra = (o: Partial<EntradaCompra> = {}): EntradaCompra => ({
  contado: 885_000,
  cuotas: 12,
  importeCuota: importeDesdeTotal(1_000_000, 12),
  diasPrimera: 30,
  ...o,
})
const tasaDe = (e: EntradaCompra) => {
  const t = calcularTasaImplicita(e)
  if (!('tasa30' in t)) throw new Error(t.estado)
  return t.tasa30
}
const G = 1 + 0.2 / 365
const R = (0.27 * 30) / 365
const dias = (e: EntradaCompra) =>
  Array.from({ length: e.cuotas }, (_, k) => e.diasPrimera + 30 * k)
const sumar = (e: EntradaCompra, f: (t: number, k: number) => number) =>
  dias(e).reduce((a, t, k) => a + e.importeCuota * f(t, k + 1), 0)

describe('tasa implícita', () => {
  it('caso 1: una cuota en el día t', () => {
    for (const [t, importeCuota] of [
      [1, 100.5],
      [30, 104],
      [45, 104],
      [200, 104],
    ])
      expect(tasaDe(compra({ contado: 100, cuotas: 1, importeCuota, diasPrimera: t }))).toBeCloseTo(
        (importeCuota / 100) ** (30 / t) - 1,
        10
      )
  })

  it('caso 2: dos cuotas, la primera a 30 días', () => {
    const [C, A] = [100, 53]
    const x = (-1 + Math.sqrt(1 + (4 * C) / A)) / 2
    expect(tasaDe(compra({ contado: C, cuotas: 2, importeCuota: A }))).toBeCloseTo(1 / x - 1, 10)
  })

  it('caso 3: dos cuotas, la primera hoy', () => {
    const [C, A] = [100, 53]
    expect(tasaDe(compra({ contado: C, cuotas: 2, importeCuota: A, diasPrimera: 0 }))).toBeCloseTo(
      A / (C - A) - 1,
      10
    )
  })

  it('caso 4: sin recargo no hay tasa, y dejar la plata quieta da igual', () => {
    const e = compra({ contado: 900, cuotas: 3, importeCuota: 300 })
    expect(calcularTasaImplicita(e)).toEqual({ estado: 'hay', tasa30: 0, tna: 0, tea: 0 })
    expect(evaluarCompra(e, sup(), []).mejor).toMatchObject({ lugar: 'quieta', conviene: 'igual' })
  })

  it('caso 5: si el primer pago ya cubre el contado no hay tasa, pero hay veredicto', () => {
    const e = compra({ contado: 100, cuotas: 3, importeCuota: 100, diasPrimera: 0 })
    expect(calcularTasaImplicita(e)).toEqual({ estado: 'sin_tasa', motivo: 'primer_pago_cubre' })
    const r = evaluarCompra(e, sup(), ['cuenta'])
    expect(r.mejor.conviene).toBe('contado')
    expect(r.inflacionDeEquilibrio).toBeNull()
  })

  it('un solo pago hoy no es financiamiento', () => {
    const e = compra({ contado: 100, cuotas: 1, importeCuota: 90, diasPrimera: 0 })
    expect(calcularTasaImplicita(e)).toEqual({ estado: 'sin_tasa', motivo: 'pago_unico' })
    expect(evaluarCompra(e, sup(), ['cuenta']).mejor).toMatchObject({
      conviene: 'cuotas',
      diferencia: 10,
    })
  })

  it('las cuotas suman menos que el contado: tasa negativa', () => {
    const e = compra({ contado: 100, cuotas: 1, importeCuota: 90 })
    const t = calcularTasaImplicita(e)
    expect(t.estado).toBe('negativa')
    expect(tasaDe(e)).toBeCloseTo(-0.1, 10)
    expect(
      tasaDe(compra({ contado: 100, cuotas: 1, importeCuota: 1, diasPrimera: 1 }))
    ).toBeCloseTo(-1, 10)
  })

  it('pasa a «más de 1.000%» justo en esa TEA', () => {
    const importe = (tea: number) => 100 * (1 + tea) ** (30 / 365)
    const con = (tea: number) =>
      calcularTasaImplicita(compra({ contado: 100, cuotas: 1, importeCuota: importe(tea) }))
    expect(con(9.99)).toMatchObject({ estado: 'hay' })
    expect(con(10.01)).toEqual({ estado: 'fuera_de_rango' })
  })
})

describe('plata necesaria hoy', () => {
  it('caso 6: contra la inflación es una anualidad', () => {
    const e = compra()
    expect(evaluarCompra(e, sup(), []).contraInflacion.necesaria).toBeCloseTo(
      (e.importeCuota * (1 - 1.02 ** -12)) / 0.02,
      4
    )
  })

  it('caso 7: cuenta sin tope', () => {
    for (const d of [0, 30, 45]) {
      const e = compra({ diasPrimera: d })
      expect(calcularPlataNecesaria(e, sup(), 'cuenta')).toBeCloseTo(
        sumar(e, (t) => G ** -t),
        4
      )
    }
  })

  it('caso 8: plazo fijo con la primera cuota a 30 días es una anualidad', () => {
    const e = compra()
    expect(calcularPlataNecesaria(e, sup(), 'plazo_fijo')).toBeCloseTo(
      (e.importeCuota * (1 - (1 + R) ** -12)) / R,
      4
    )
  })

  it('caso 9: plazo fijo a 45 días, con 15 en la cuenta', () => {
    const e = compra({ diasPrimera: 45 })
    expect(calcularPlataNecesaria(e, sup(), 'plazo_fijo')).toBeCloseTo(
      sumar(e, (_, k) => (1 + R) ** -k) / G ** 15,
      4
    )
  })

  it('caso 10: dólar', () => {
    const e = compra({ diasPrimera: 45 })
    expect(calcularPlataNecesaria(e, sup({ dolarVariacion: 0.03 }), 'dolar')).toBeCloseTo(
      sumar(e, (t) => 1.03 ** (-t / 30)),
      4
    )
  })

  it('UVA: vence cada 90 días y el resto espera en la cuenta', () => {
    const e = compra({ cuotas: 4 }) // Días 30, 60, 90 y 120.
    const f = 1.02 ** 3 * (1 + (0.01 * 90) / 365)
    const esperado = e.importeCuota * (G ** -30 + G ** -60 + 1 / f + 1 / f / G ** 30)
    expect(calcularPlataNecesaria(e, sup(), 'uva')).toBeCloseTo(esperado, 4)
  })

  it('préstamo: como un plazo fijo a su tasa', () => {
    const e = compra()
    const r = (0.36 * 30) / 365
    expect(calcularPlataNecesaria(e, sup(), 'prestamo')).toBeCloseTo(
      (e.importeCuota * (1 - (1 + r) ** -12)) / r,
      4
    )
  })

  it('caso 11: con tope, avanzar desde lo apartado y pagar cada cuota deja saldo 0', () => {
    for (const [tope, diasPrimera] of [
      [1_000_000, 30],
      [250_000, 0],
      [100_000, 47],
      [0, 30],
    ]) {
      const e = compra({ importeCuota: 250_000, diasPrimera })
      const pagos = dias(e)
      let saldo = calcularPlataNecesaria(e, sup({ cuentaTope: tope }), 'cuenta')
      for (let d = 0; d <= pagos[pagos.length - 1]; d++) {
        if (d > 0) saldo += (Math.min(saldo, tope) * 0.2) / 365
        if (pagos.includes(d)) saldo -= e.importeCuota
        expect(saldo).toBeGreaterThan(-0.001)
      }
      expect(saldo).toBeCloseTo(0, 3)
    }
  })

  it('caso 12: un tope mayor que todo lo que se paga no cambia nada', () => {
    const e = compra()
    expect(calcularPlataNecesaria(e, sup({ cuentaTope: 1_000_001 }), 'cuenta')).toBe(
      calcularPlataNecesaria(e, sup(), 'cuenta')
    )
  })
})

describe('veredicto', () => {
  it('caso 13: el ejemplo de docs/dominio.md, donde las dos lecturas se contradicen', () => {
    const r = evaluarCompra(compra(), sup(), ['cuenta'])
    const e = compra()
    const enCuenta = sumar(e, (t) => G ** -t)
    expect(r.mejor).toMatchObject({ lugar: 'cuenta', conviene: 'contado' })
    expect(r.mejor.diferencia).toBeCloseTo(enCuenta - 885_000, 4)
    expect(r.contraInflacion.conviene).toBe('cuotas')
    expect(r.seContradicen).toBe(true)
    expect(evaluarCompra(e, sup(), ['cuenta', 'plazo_fijo'])).toMatchObject({
      mejor: { lugar: 'plazo_fijo', conviene: 'cuotas' },
      seContradicen: false,
    })
  })

  it('caso 14: la inflación da vuelta su lectura en el equilibrio y no toca el veredicto', () => {
    const e = compra()
    const equilibrio = tasaDe(e)
    const con = (inflacion: number) => evaluarCompra(e, sup({ inflacion }), ['cuenta'])
    expect(con(equilibrio - 0.0005).contraInflacion.conviene).toBe('contado')
    expect(con(equilibrio + 0.0005).contraInflacion.conviene).toBe('cuotas')
    expect(con(0.2).mejor).toEqual(con(0).mejor)
    expect(con(0).inflacionDeEquilibrio).toBe(equilibrio)
  })

  // Caso 15: los aportes no son un dato de entrada de estas funciones, así que no pueden cambiarlas.

  it('con el descuento mínimo, contado y cuotas quedan iguales', () => {
    const e = compra()
    const { descuentoMinimo } = evaluarCompra(e, sup(), ['cuenta', 'plazo_fijo'])
    const alLimite = compra({ contado: 1_000_000 * (1 - descuentoMinimo) })
    expect(evaluarCompra(alLimite, sup(), ['cuenta', 'plazo_fijo']).mejor.conviene).toBe('igual')
  })

  it('la tasa equivalente de un plazo fijo es la del plazo fijo', () => {
    const pf = evaluarCompra(compra(), sup(), ['plazo_fijo']).alternativas[0]
    expect('tasa30' in pf.equivalente && pf.equivalente.tasa30).toBeCloseTo(R, 10)
  })

  it('ordena las activas y siempre incluye la plata quieta, que gana si todo lo demás pierde', () => {
    const r = evaluarCompra(compra(), sup({ dolarVariacion: -0.05 }), ['dolar'])
    expect(r.alternativas.map((a) => a.lugar)).toEqual(['quieta', 'dolar'])
    expect(r.descuentoMinimo).toBe(0)
  })

  it('un dato inválido da error', () => {
    expect(() => evaluarCompra(compra({ contado: 0 }), sup(), [])).toThrow(EntradaInvalida)
    expect(() => evaluarCompra(compra({ cuotas: 1.5 }), sup(), [])).toThrow(EntradaInvalida)
    expect(() => evaluarCompra(compra(), sup({ inflacion: NaN }), [])).toThrow(EntradaInvalida)
  })
})
