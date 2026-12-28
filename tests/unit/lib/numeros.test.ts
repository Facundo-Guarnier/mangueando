import { describe, expect, it } from 'vitest'
import {
  agruparAlEscribir,
  conSigno,
  formatearPesos,
  formatearPorcentaje,
  leerNumero,
} from '@/lib/numeros'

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

/** Aplica teclas sobre `1.4|50` (la barra es el cursor); `<` borra para atrás. */
function teclear(inicio: string, teclas: string): string {
  const [antes, despues] = inicio.split('|')
  let cursor = antes.length
  let texto = antes + despues
  for (const t of teclas) {
    const borra = t === '<'
    const izquierda = texto.slice(0, borra ? Math.max(0, cursor - 1) : cursor) + (borra ? '' : t)
    const r = agruparAlEscribir(izquierda + texto.slice(cursor), texto, izquierda.length)
    texto = r.texto
    cursor = r.cursor
  }
  return `${texto.slice(0, cursor)}|${texto.slice(cursor)}`
}

describe('agruparAlEscribir', () => {
  it.each([
    ['|', '100000', '100.000|'],
    ['|', '1234567', '1.234.567|'],
    ['|', '100.000', '100.000|'],
    ['|', '1.000.000', '1.000.000|'],
    ['|', '1234.5', '1.234,5|'],
    ['|', '1234,56', '1.234,56|'],
    ['|', '0,500', '0,500|'],
    ['|', '-1500', '-1.500|'],
    ['|', '12,5,', '12,5|'],
    // Editar en el medio
    ['100.000|', '<', '10.000|'],
    ['1.450|', '<', '145|'],
    ['1|.450', '2', '12|.450'],
    ['100.|000', '<', '100|.000'],
    ['100.|000', '<<', '10|.000'],
    ['1.2|34,5', '9', '12.9|34,5'],
    ['1|.000.000', '<2', '2|.000.000'],
    ['1,000|5', '<', '1,00|5'],
  ])('«%s» + «%s» → «%s»', (inicio, teclas, final) => expect(teclear(inicio, teclas)).toBe(final))

  it.each([
    ['885000', '885.000'],
    ['1,234.56', '1.234,56'],
    ['$ 1.450', '1.450'],
    ['abc', 'abc'],
  ])('pegar «%s» → «%s»', (pegado, texto) =>
    expect(agruparAlEscribir(pegado, '', pegado.length)).toEqual({ texto, cursor: texto.length })
  )

  it('pegar cifras en el medio no las vuelve decimales', () =>
    expect(agruparAlEscribir('1.49950', '1.450', 5).texto).toBe('149.950'))
})
