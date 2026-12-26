import { beforeEach, describe, expect, it, vi } from 'vitest'
import { abrirEscenario, crearEscenario } from '@/estado/cambios'
import { CLAVE, CLAVE_DANADA, guardarDatos, leerDatos } from '@/guardado/almacen'
import type { Datos, Escenario } from '@/guardado/esquema'
import { COMPRA_DE_EJEMPLO, DATOS_INICIALES } from '@/guardado/iniciales'
import { exportarEscenarios, leerArchivo, sumarEscenarios } from '@/guardado/intercambio'
import { armarCompra } from '@/estado/cambios'
import { evaluarCompra } from '@/motor/cuotas'
import { simular } from '@/motor/simulador'

const base = { id: 'a', nombre: 'Heladera', creado: '2026-12-26T12:00:00.000Z' }
const conCompra: Datos = {
  ...DATOS_INICIALES,
  cuotas: { ...DATOS_INICIALES.cuotas, ...COMPRA_DE_EJEMPLO },
}
const evaluar = (d: Datos) => evaluarCompra(armarCompra(d.cuotas)!, d.supuestos, d.cuotas.activas)

beforeEach(() => localStorage.clear())

describe('almacén', () => {
  it('devuelve lo mismo que se guardó', () => {
    expect(guardarDatos(conCompra)).toBe(true)
    expect(leerDatos()).toEqual({ datos: conCompra, aviso: null })
  })

  it.each([
    ['texto que no es JSON', '{roto'],
    ['una versión futura', JSON.stringify({ ...DATOS_INICIALES, version: 2 })],
    [
      'una tasa fuera de rango',
      JSON.stringify({
        ...DATOS_INICIALES,
        supuestos: { ...DATOS_INICIALES.supuestos, cuentaTna: -1 },
      }),
    ],
  ])('con %s avisa y deja una copia', (_, texto) => {
    localStorage.setItem(CLAVE, texto)
    expect(leerDatos()).toEqual({ datos: DATOS_INICIALES, aviso: 'danado' })
    expect(localStorage.getItem(CLAVE_DANADA)).toBe(texto)
  })

  it('dice que no pudo guardar', () => {
    const espia = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('lleno', 'QuotaExceededError')
    })
    expect(guardarDatos(conCompra)).toBe(false)
    espia.mockRestore()
  })
})

describe('escenarios', () => {
  const otrosSupuestos: Datos = {
    ...DATOS_INICIALES,
    supuestos: { ...DATOS_INICIALES.supuestos, inflacion: 0.08, plazoFijoTna: 0.9 },
  }

  it('exportado, importado y abierto con otros supuestos da el mismo resultado', () => {
    const escenarios = [
      crearEscenario(conCompra, 'cuotas', base),
      crearEscenario(conCompra, 'simulador', { ...base, id: 'b' }),
    ]
    const leido = leerArchivo(exportarEscenarios(escenarios))
    if (!leido.ok) throw new Error(leido.motivo)

    const cuotas = abrirEscenario(otrosSupuestos, leido.escenarios[0])
    expect(evaluar(cuotas)).toEqual(evaluar(conCompra))
    // Escritos a mano: el próximo dato del BCRA no los cambia.
    expect(cuotas.origenes.inflacion.tipo).toBe('manual')

    const simulador = abrirEscenario(otrosSupuestos, leido.escenarios[1])
    expect(simular(simulador.simulador.entrada, simulador.supuestos)).toEqual(
      simular(conCompra.simulador.entrada, conCompra.supuestos)
    )
  })

  it.each([
    ['no es JSON', 'hola', 'JSON'],
    ['es de otra app', '{"a":1}', 'Mangueando'],
    ['es de otra versión', '{"app":"mangueando","version":9,"escenarios":[{}]}', 'otra versión'],
    ['está vacío', '{"app":"mangueando","version":1,"escenarios":[]}', 'ningún escenario'],
  ])('rechaza un archivo que %s y dice por qué', (_, texto, motivo) => {
    const leido = leerArchivo(texto)
    expect(leido.ok ? '' : leido.motivo).toContain(motivo)
  })

  it('con un escenario malo no importa ninguno, y nombra cuál y qué campo', () => {
    const bueno = crearEscenario(conCompra, 'cuotas', base)
    const malo = {
      ...bueno,
      nombre: 'Tele',
      supuestos: { ...bueno.supuestos, inflacion: 'mucha' },
    } as unknown as Escenario
    const leido = leerArchivo(exportarEscenarios([bueno, malo]))
    expect(leido.ok ? '' : leido.motivo).toMatch(/«Tele».*supuestos → inflacion/)
  })

  it('al sumar no repite los idénticos ni pisa los distintos', () => {
    const a = crearEscenario(conCompra, 'cuotas', base)
    const distinto = { ...a, nombre: 'Otra' }
    expect(sumarEscenarios([a], [a], () => 'x')).toEqual({ escenarios: [a], sumados: 0 })
    expect(sumarEscenarios([a], [distinto], () => 'x')).toEqual({
      escenarios: [a, { ...distinto, id: 'x' }],
      sumados: 1,
    })
  })
})
