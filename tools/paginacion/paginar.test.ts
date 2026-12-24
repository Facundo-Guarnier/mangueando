import { describe, it, expect, vi } from 'vitest'
import { traerTodo } from '@/lib/paginar'

/**
 * PostgREST corta en 1000 filas por respuesta y **⊥ avisa**: devuelve las primeras 1000 con
 * status 200. En el export eso significa un backup incompleto con el usuario creyendo que se
 * llevó todo — el modo de falla es indistinguible del éxito, que es el peor de todos.
 *
 * Verificado sobre el contenedor: `PGRST_DB_MAX_ROWS=1000`.
 */

/** Simula una tabla de N filas respondiendo por rangos, como PostgREST. */
function tablaFalsa(total: number) {
  const filas = Array.from({ length: total }, (_, i) => ({ id: i }))
  return vi.fn(async (desde: number, hasta: number) => ({
    data: filas.slice(desde, hasta + 1),
    error: null,
  }))
}

describe('traerTodo', () => {
  it('trae TODO lo que pasa del tope de 1000, ⊥ solo la primera página', async () => {
    // Con la implementación vieja (una sola query sin `.range()`) esto devolvía 1000 y daba
    // "exportación completada": 500 notas afuera del backup, sin error.
    const pagina = tablaFalsa(1500)
    const filas = await traerTodo<{ id: number }>('prueba', pagina)

    expect(filas).toHaveLength(1500)
    expect(pagina).toHaveBeenCalledTimes(2)
    expect(pagina).toHaveBeenNthCalledWith(1, 0, 999)
    expect(pagina).toHaveBeenNthCalledWith(2, 1000, 1999)
  })

  it('para cuando una página vuelve incompleta, ⊥ pide una de más', async () => {
    const pagina = tablaFalsa(300)
    const filas = await traerTodo<{ id: number }>('prueba', pagina)

    expect(filas).toHaveLength(300)
    expect(pagina).toHaveBeenCalledTimes(1)
  })

  it('el borde exacto: un múltiplo de 1000 pide una página más para saber que terminó', async () => {
    // Con 1000 justas ⊥ se puede distinguir "hay mas" de "termino" sin preguntar de nuevo.
    const pagina = tablaFalsa(1000)
    const filas = await traerTodo<{ id: number }>('prueba', pagina)

    expect(filas).toHaveLength(1000)
    expect(pagina).toHaveBeenCalledTimes(2)
  })

  it('una tabla vacía ⊥ rompe', async () => {
    const filas = await traerTodo<{ id: number }>('prueba', tablaFalsa(0))
    expect(filas).toEqual([])
  })

  it('si una página falla TIRA, ⊥ devuelve lo parcial', async () => {
    // Devolver lo que se alcanzó a traer produce un zip incompleto que el usuario guarda como
    // backup. El llamador ya tiene try/catch y muestra "Error al exportar".
    const pagina = vi.fn(async () => ({ data: null, error: { message: 'se cayó' } }))

    await expect(traerTodo('las tareas', pagina)).rejects.toThrow(/las tareas.*se cayó/)
  })
})
