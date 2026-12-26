import { describe, expect, it } from 'vitest'
import { conSigno, formatearPesos, formatearPorcentaje, leerNumero } from '@/lib/numeros'

const S = '\u00a0'

describe('leerNumero', () => {
  it.each([
    ['885000', 885000],
    ['885.000', 885000],
    ['885,000', 885000],
    ['1.234.567', 1234567],
    ['1.234,56', 1234.56],
    ['1,234.56', 1234.56],
    ['1234,5', 1234.5],
    ['1234.5', 1234.5],
    ['$ 1.450', 1450],
    ['0,500', 0.5],
    ['12,', 12],
    ['-5', -5],
  ])('monto «%s» → %d', (texto, n) => expect(leerNumero(texto, 'pesos')).toBe(n))

  it.each([
    ['1,755', 1.755],
    ['1.755', 1.755],
    ['27', 27],
    ['23,5%', 23.5],
  ])('porcentaje «%s» → %d', (texto, n) => expect(leerNumero(texto, 'porcentaje')).toBe(n))

  it.each(['', 'abc', '1.23.456', '1,2,3', '1.234,5,6', '--5', '1e5', '.', '1.234.56'])(
    'rechaza «%s»',
    (texto) => expect(leerNumero(texto, 'pesos')).toBeNull()
  )
})

describe('formatos', () => {
  it('muestra centavos solo en montos chicos', () => {
    expect(formatearPesos(105.516)).toBe(`$${S}105,52`)
    expect(formatearPesos(15467.8)).toBe(`$${S}15.468`)
    expect(formatearPesos(-12.5)).toBe(`−$${S}12,50`)
  })
  it('no escribe un cero negativo', () => {
    expect(formatearPesos(-0.001)).toBe(`$${S}0,00`)
    expect(formatearPorcentaje(-0.000001)).toBe('0%')
  })
  it('pone el signo una sola vez', () => {
    expect(conSigno(formatearPorcentaje(0.05), 1)).toBe('+5%')
    expect(conSigno(formatearPorcentaje(-0.05), -1)).toBe('−5%')
  })
})
