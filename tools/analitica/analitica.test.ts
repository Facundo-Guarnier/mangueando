import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  capturar,
  configurarAnalitica,
  identificar,
  resetearAnalitica,
  type ProveedorAnalitica,
} from '@/analitica'

/**
 * Lo que se testea acá ⊥ es "que la métrica llegue". Es **que ⊥ salga lo que ⊥ tiene que salir**,
 * y que la app ⊥ se rompa por una métrica.
 *
 * La asimetría importa: si un evento ⊥ llega, se pierde un dato. Si sale el título de una nota,
 * el dato del usuario **ya está en un servidor ajeno** y ⊥ hay vuelta atrás.
 */

const fake = {
  capturar: vi.fn(),
  identificar: vi.fn(),
  reset: vi.fn(),
  nombre: 'fake',
} satisfies ProveedorAnalitica

beforeEach(() => {
  vi.clearAllMocks()
  configurarAnalitica(fake)
})

afterEach(() => {
  configurarAnalitica(null)
  vi.restoreAllMocks()
})

describe('analitica — privacidad', () => {
  it('🔴 BLOQUEA un payload con una clave prohibida, aunque los tipos se hayan salteado', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    // Así entra en la vida real: un `as never` para "salir del paso", o un payload dinámico.
    capturar('item_creado', { origen: 'manual', largo: 10, titulo: 'Comprar pan' } as never)

    expect(fake.capturar).not.toHaveBeenCalled()
    expect(error).toHaveBeenCalledWith(expect.stringContaining('BLOQUEADO'))
  })

  it.each(['title', 'content', 'email', 'nombre', 'DESCRIPCION'])(
    'bloquea la clave "%s" (sin importar mayúsculas)',
    (clave) => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      capturar('accion_de_valor_completada', { item_id: 'i1', [clave]: 'x' } as never)
      expect(fake.capturar).not.toHaveBeenCalled()
    }
  )

  it('avisa en vez de descartar en silencio', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    capturar('item_creado', { origen: 'manual', largo: 1, content: 'x' } as never)

    // Tirarlo callado dejaría el bug vivo: el punto ⊥ es que ⊥ salga esta vez, es que se arregle.
    expect(error).toHaveBeenCalledOnce()
  })

  it('deja pasar un payload legítimo', () => {
    capturar('accion_de_valor_completada', { item_id: 'i1', contenedor_id: 'c1' })

    expect(fake.capturar).toHaveBeenCalledWith('accion_de_valor_completada', {
      item_id: 'i1',
      contenedor_id: 'c1',
    })
  })

  it('identifica con el UUID, ⊥ con el mail', () => {
    identificar('a3f1c2d4-0000-4000-8000-000000000001')
    expect(fake.identificar).toHaveBeenCalledWith('a3f1c2d4-0000-4000-8000-000000000001')
  })
})

describe('analitica — ⊥ puede romper la app', () => {
  it('sin proveedor configurado, ⊥ hace nada y ⊥ tira', () => {
    configurarAnalitica(null)
    expect(() =>
      capturar('accion_de_valor_completada', { item_id: 'i', contenedor_id: 'c' })
    ).not.toThrow()
  })

  it('si el proveedor TIRA, la llamada ⊥ propaga la excepción', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    configurarAnalitica({
      nombre: 'roto',
      capturar: () => {
        throw new Error('el SDK explotó')
      },
      identificar: () => {
        throw new Error('boom')
      },
      reset: () => {
        throw new Error('boom')
      },
    })

    // Una métrica que rompe la acción del usuario es peor que ⊥ tener la métrica.
    expect(() =>
      capturar('accion_de_valor_completada', { item_id: 'i', contenedor_id: 'c' })
    ).not.toThrow()
    expect(() => identificar('u1')).not.toThrow()
    expect(() => resetearAnalitica()).not.toThrow()
  })

  it('resetea al cerrar sesión', () => {
    resetearAnalitica()
    // Sin esto, los eventos del próximo usuario se le cuelgan al anterior.
    expect(fake.reset).toHaveBeenCalledOnce()
  })
})
