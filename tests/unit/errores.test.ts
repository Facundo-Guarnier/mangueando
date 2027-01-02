import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  configurarReporteDeErrores,
  redactar,
  reportarError,
  type ProveedorErrores,
} from '@/errores'

/**
 * Un reporter de errores es el lugar **más fácil** por donde se filtran datos del usuario, y el
 * menos mirado: nadie lee lo que manda, se asume que "es solo el stack".
 *
 * ⊥ lo es. Un `PostgrestError` de Supabase trae el **detalle de la fila** que falló — o sea el
 * contenido de la nota. Un 401 de un proveedor trae el header con el token.
 */

const fake = { nombre: 'fake', reportar: vi.fn() } satisfies ProveedorErrores

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  configurarReporteDeErrores(fake)
})

afterEach(() => {
  configurarReporteDeErrores(null)
  vi.restoreAllMocks()
})

describe('redactar', () => {
  it('tapa un JWT', () => {
    // JWT de BAJA ENTROPIA a proposito. El de ejemplo de jwt.io hace saltar a gitleaks en el
    // pre-commit — y con razon: tiene forma de secreto. Este matchea igual el patron de redaccion
    // y ⊥ deja ninguna cadena con pinta de credencial en el repo.
    const jwt = 'eyJAAAAAAAAAAAA.eyJBBBBBBBBBBBB.CCCCCCCCCCCCCC'
    expect(redactar(`falló con ${jwt}`)).toBe('falló con [JWT]')
  })

  // Partidos a propósito: Netlify busca secretos en el repo y frena el build si los ve enteros.
  it.each([
    ['sbp_' + '1234567890abcdef1234', '[TOKEN]'],
    ['sk-' + 'abcdefghijklmnop12345', '[TOKEN]'],
    ['ghp_' + 'ABCDEFGHIJKLMNOP1234', '[TOKEN]'],
  ])('tapa el token %s', (token, esperado) => {
    expect(redactar(`clave ${token} inválida`)).toBe(`clave ${esperado} inválida`)
  })

  it('tapa un header Authorization', () => {
    expect(redactar('Bearer abcdefghijklmnopqrstuvwxyz')).toBe('Bearer [TOKEN]')
  })

  it('tapa un mail', () => {
    expect(redactar('usuario facundo@ejemplo.com no encontrado')).toBe(
      'usuario [EMAIL] no encontrado'
    )
  })

  it('⊥ toca el texto que ⊥ es sensible', () => {
    expect(redactar('No se pudo guardar la nota')).toBe('No se pudo guardar la nota')
  })
})

describe('reportarError', () => {
  it('redacta el MENSAJE antes de mandarlo', () => {
    reportarError(new Error('falló para facundo@ejemplo.com'))

    const [enviado] = fake.reportar.mock.calls[0]
    expect(enviado.message).toBe('falló para [EMAIL]')
    expect(enviado.message).not.toContain('facundo@')
  })

  it('redacta también el stack', () => {
    const error = new Error('x')
    error.stack = 'Error: x\n  at foo (sbp_' + '1234567890abcdef1234)'

    reportarError(error)

    expect(fake.reportar.mock.calls[0][0].stack).toContain('[TOKEN]')
  })

  it('recorta el stack a 5 líneas', () => {
    const error = new Error('x')
    error.stack = Array.from({ length: 200 }, (_, i) => `  at linea${i}`).join('\n')

    reportarError(error)

    // Un stack de bundle minificado son cientos de líneas de vendor.js que ⊥ aportan nada.
    expect(fake.reportar.mock.calls[0][0].stack?.split('\n')).toHaveLength(5)
  })

  it('redacta los extras del contexto', () => {
    reportarError(new Error('x'), { extra: { detalle: 'token sbp_' + '1234567890abcdef1234' } })

    const [, ctx] = fake.reportar.mock.calls[0]
    expect(ctx.extra.detalle).toBe('token [TOKEN]')
  })

  it('⊥ muta el error original', () => {
    const original = new Error('mail: facundo@ejemplo.com')
    reportarError(original)

    // Quien lo capturó puede seguir usándolo para decidir qué hacer.
    expect(original.message).toBe('mail: facundo@ejemplo.com')
  })

  it('SIEMPRE loguea a la consola, haya proveedor o ⊥', () => {
    configurarReporteDeErrores(null)
    reportarError(new Error('algo'))

    // Si el reporte remoto ⊥ está configurado, el error ⊥ puede desaparecer.
    expect(console.error).toHaveBeenCalled()
  })

  it('si el proveedor TIRA, ⊥ propaga', () => {
    configurarReporteDeErrores({
      nombre: 'roto',
      reportar: () => {
        throw new Error('el SDK explotó')
      },
    })

    // Un reporter que rompe convierte un error manejado en uno que ⊥ lo está.
    expect(() => reportarError(new Error('x'))).not.toThrow()
  })
})

describe('redactar con textos largos', () => {
  it('no se cuelga con una palabra de 200 mil letras', () => {
    const inicio = performance.now()
    expect(redactar('a'.repeat(200_000))).toHaveLength(200_000)
    // Antes tardaba más de un minuto; holgado para una PC cargada.
    expect(performance.now() - inicio).toBeLessThan(5_000)
  })

  it('dos mails pegados por un signo se borran los dos', () => {
    expect(redactar('ana@mail.com+beto@mail.com')).toBe('[EMAIL][EMAIL]')
  })
})
