import { expect, it } from 'vitest'
import {
  interanualATasa30,
  tasa30ATea,
  tasa30ATna,
  tnaATasa30,
  tnaDiariaATasa30,
  tnaDiariaATea,
} from '@/motor/tasas'

it('TNA y tasa de 30 días son ida y vuelta', () => {
  expect(tnaATasa30(0.365)).toBeCloseTo(0.03, 12)
  expect(tasa30ATna(tnaATasa30(0.27))).toBeCloseTo(0.27, 12)
})

it('la TEA de una tasa de 30 días capitaliza 365 ÷ 30 veces', () => {
  expect(tasa30ATea(0.03)).toBeCloseTo(Math.exp((365 / 30) * Math.log(1.03)) - 1, 12)
})

it('la cuenta capitaliza a diario: con la misma TNA rinde más que un plazo fijo', () => {
  expect(tnaDiariaATasa30(0.2)).toBeCloseTo((1 + 0.2 / 365) ** 30 - 1, 12)
  expect(tnaDiariaATasa30(0.2)).toBeGreaterThan(tnaATasa30(0.2))
  expect(tnaDiariaATea(0.2)).toBeCloseTo((1 + 0.2 / 365) ** 365 - 1, 12)
})

it('una inflación interanual pasada a 30 días vuelve a dar la interanual', () => {
  expect((1 + interanualATasa30(0.25)) ** (365 / 30)).toBeCloseTo(1.25, 12)
})
