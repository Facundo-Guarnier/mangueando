import { describe, expect, it, afterEach, vi } from 'vitest'
import { causaDeError } from '@/lib/causa-de-error'

function conError(props: Record<string, unknown>) {
  return Object.assign(new Error((props.message as string) ?? 'x'), props)
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('causaDeError', () => {
  it('sin error ⟶ desconocida, ⊥ revienta', () => {
    expect(causaDeError(null)).toBe('desconocida')
    expect(causaDeError(undefined)).toBe('desconocida')
  })

  it.each([
    [401, 'sin-permiso'],
    [403, 'sin-permiso'],
    [404, 'no-existe'],
    [500, 'servidor'],
    [503, 'servidor'],
  ])('status %i ⟶ %s', (status, esperado) => {
    expect(causaDeError(conError({ status }))).toBe(esperado)
  })

  it.each([
    ['42501', 'sin-permiso'],
    ['PGRST116', 'no-existe'],
  ])('código %s de Postgres/PostgREST ⟶ %s', (code, esperado) => {
    expect(causaDeError(conError({ code }))).toBe(esperado)
  })

  it('«Failed to fetch» ⟶ sin-conexion', () => {
    expect(causaDeError(conError({ message: 'Failed to fetch' }))).toBe('sin-conexion')
  })

  /**
   * 🔴 El caso que justifica el orden del código: estar offline **gana** sobre el status. Un 500
   * que llegó de un service worker con el dispositivo sin red ⊥ es un problema del servidor, y
   * decirle «probá en un momento» manda al usuario a esperar algo que ⊥ va a cambiar.
   */
  it('offline gana sobre el status', () => {
    vi.stubGlobal('navigator', { onLine: false })
    expect(causaDeError(conError({ status: 500 }))).toBe('sin-conexion')
  })

  it('online ⊥ fuerza nada: el status sigue mandando', () => {
    vi.stubGlobal('navigator', { onLine: true })
    expect(causaDeError(conError({ status: 500 }))).toBe('servidor')
  })

  it('un error raro cae en desconocida, que SÍ ofrece reintentar', () => {
    expect(causaDeError(conError({ status: 418 }))).toBe('desconocida')
  })
})
