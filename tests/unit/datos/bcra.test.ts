import { describe, expect, it, vi } from 'vitest'
import { consultarBcra, type DatosBcra } from '@/datos/bcra'
import { aplicarBcra, cambiarSupuestos, usarDatoBcra } from '@/estado/cambios'
import { DATOS_INICIALES } from '@/guardado/iniciales'

const CRUDOS: Record<string, { fecha: string; valor: number }> = {
  '4': { fecha: '2026-12-24', valor: 1654.74 },
  '27': { fecha: '2026-11-30', valor: 1.5 },
  '29': { fecha: '2026-11-30', valor: 23.5 },
}
const api = (crudos: Record<string, unknown> = CRUDOS, status = 200) =>
  vi.fn((url: string) => {
    const id = /monetarias\/(\d+)/.exec(url)![1]
    const cuerpo = { status, results: [{ idVariable: Number(id), detalle: [crudos[id]] }] }
    return Promise.resolve(new Response(JSON.stringify(cuerpo), { status }))
  }) as unknown as typeof fetch

const datos = (): Promise<DatosBcra> => consultarBcra(1, api())

describe('consultarBcra', () => {
  it('pasa la inflación interanual esperada a 30 días', async () => {
    const d = await datos()
    expect(d.inflacionEsperada.valor).toBeCloseTo((1 + 23.5 / 100) ** (30 / 365) - 1, 12)
    expect(d.inflacionMensual.valor).toBeCloseTo(1.5 / 100, 12)
    expect(d.dolar).toEqual(CRUDOS['4'])
  })

  it.each([
    ['el servidor falla', api(CRUDOS, 500)],
    ['falta un dato', api({ ...CRUDOS, '4': undefined })],
    ['el valor no es un número', api({ ...CRUDOS, '27': { fecha: '2026-11-30', valor: 'x' } })],
    ['la fecha no existe', api({ ...CRUDOS, '29': { fecha: '2026-02-31', valor: 20 } })],
    ['el valor es absurdo', api({ ...CRUDOS, '4': { fecha: '2026-12-24', valor: 0 } })],
  ])('falla entero si %s', async (_, pedir) => {
    await expect(consultarBcra(1, pedir)).rejects.toThrow()
  })
})

describe('aplicarBcra', () => {
  it('no pisa lo escrito a mano y actualiza lo demás', async () => {
    const d = aplicarBcra(cambiarSupuestos(DATOS_INICIALES, { inflacion: 0.05 }), await datos())
    expect(d.supuestos.inflacion).toBe(0.05)
    expect(d.origenes.inflacion).toEqual({ tipo: 'manual' })
    expect(d.supuestos.dolarPrecio).toBe(1654.74)
    expect(d.origenes.dolarPrecio).toEqual({ tipo: 'bcra', fecha: '2026-12-24' })
  })

  it('no toca ninguna tasa ni tope', async () => {
    const antes = DATOS_INICIALES.supuestos
    const { inflacion, dolarPrecio, ...resto } = aplicarBcra(
      DATOS_INICIALES,
      await datos()
    ).supuestos
    expect({ inflacion: antes.inflacion, dolarPrecio: antes.dolarPrecio, ...resto }).toEqual(antes)
    expect(inflacion).not.toBe(antes.inflacion)
    expect(dolarPrecio).not.toBe(antes.dolarPrecio)
  })

  it('se puede volver al dato del BCRA', async () => {
    const manual = cambiarSupuestos(DATOS_INICIALES, { inflacion: 0.05 })
    const d = usarDatoBcra(manual, await datos(), 'inflacion')
    expect(d.origenes.inflacion.tipo).toBe('bcra')
    expect(d.supuestos.inflacion).toBeCloseTo(1.235 ** (30 / 365) - 1, 12)
  })

  it('con los mismos datos devuelve el mismo objeto', async () => {
    const d = aplicarBcra(DATOS_INICIALES, await datos())
    expect(aplicarBcra(d, await datos())).toBe(d)
  })
})
