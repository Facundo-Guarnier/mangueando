import { expect, it } from 'vitest'
import { simular } from '@/motor/simulador'
import {
  buscarPlazosCortados,
  elegirMayor,
  resumirDolar,
  resumirFinales,
  totalizarPrestamo,
  verSimulacion,
} from '@/motor/vistas'
import { ent, sup } from './configuracion'

const TODAS = [
  'cuenta',
  'plazo_fijo',
  'uva',
  'dolar',
  'prestamo_reinvertido',
  'prestamo_quieto',
] as const

it('en pesos de hoy, lo que sigue a la inflación no gana ni pierde', () => {
  const s = sup()
  const v = verSimulacion(simular(ent({ aporte: 10 }), s), s, 'real')
  v.series.inflacion.forEach((valor, dia) => expect(valor).toBeCloseTo(v.puesto[dia], 8))
})

it('en dólares de hoy, tener dólares pierde justo la inflación en dólares', () => {
  const s = sup({ dolarInflacion: 0.04 })
  const v = verSimulacion(simular(ent({ dias: 365 }), s), s, 'dolar')
  expect(v.series.dolar[365]).toBeCloseTo(100 / 1450 / 1.04, 10)
})

it('la mayor se elige solo entre las visibles, y un empate no tiene ganadora', () => {
  const s = sup()
  const finales = resumirFinales(verSimulacion(simular(ent(), s), s, 'nominal'))
  expect(elegirMayor(finales, TODAS, 'nominal')).toBe('prestamo_reinvertido')
  expect(elegirMayor(finales, ['cuenta', 'uva'], 'nominal')).toBe('uva')
  expect(elegirMayor(finales, ['inflacion'], 'nominal')).toBeNull()
  const cuenta = finales[0]
  expect(elegirMayor([cuenta, { ...cuenta, id: 'uva' }], TODAS, 'nominal')).toBeNull()
})

it('la ganancia se mide sobre todo lo puesto, aportes incluidos', () => {
  const s = sup({ cuentaTna: 0 })
  const [cuenta] = resumirFinales(verSimulacion(simular(ent({ aporte: 10 }), s), s, 'nominal'))
  expect(cuenta).toMatchObject({ valor: 130, ganancia: 0, gananciaRelativa: 0 })
})

it('avisa cuando la duración corta un plazo', () => {
  expect(buscarPlazosCortados(ent(), sup())).toEqual([])
  expect(buscarPlazosCortados(ent({ dias: 100 }), sup())).toEqual([
    { id: 'plazo_fijo', faltan: 20 },
    { id: 'uva', faltan: 80 },
  ])
  // El aporte del día 60 cumple 30 días al final: le faltan 60 para vencer.
  expect(buscarPlazosCortados(ent({ aporte: 10 }), sup())).toEqual([{ id: 'uva', faltan: 60 }])
})

it('dólar: el precio de empate es el de hoy ajustado por inflación', () => {
  const d = resumirDolar(100, 90, sup({ dolarVariacion: 0.02 }))
  expect(d.precioDeEmpate).toBeCloseTo(1450 * 1.02 ** 3, 8)
  expect(d.precioFinal).toBeCloseTo(d.precioDeEmpate, 8)
  expect(d.resultadoReal).toBeCloseTo(0, 12)
})

it('préstamo con impago: lo perdido es lo adeudado que no se recupera', () => {
  const e = ent({ impago: 'total', impagoDesde: 1, impagoRecupera: 0.25 })
  const totales = totalizarPrestamo(simular(e, sup()), e)
  expect(totales.cobrado).toBe(0)
  expect(totales.perdida).toBeCloseTo(75, 8)
})
