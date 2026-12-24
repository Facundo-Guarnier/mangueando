import { describe, it, expect } from 'vitest'
import { mensajeDeErrorDeFuncion } from '@/lib/errores-edge' // ← ajustar a donde lo copies

/** Como lo arma supabase-js: mensaje constante + el `Response` real en `.context`. */
function errorHttpDeFuncion(cuerpo: string, tipo = 'application/json') {
  const e = new Error('Edge Function returned a non-2xx status code')
  e.name = 'FunctionsHttpError'
  return Object.assign(e, {
    context: new Response(cuerpo, { status: 400, headers: { 'content-type': tipo } }),
  })
}

describe('mensajeDeErrorDeFuncion', () => {
  it('rescata el mensaje que escribió la edge function', async () => {
    const error = errorHttpDeFuncion(
      JSON.stringify({
        error: 'MODEL_NOT_CONFIGURED',
        message: 'Faltan configurar los modelos para Evaluador y Redactor.',
      })
    )

    expect(await mensajeDeErrorDeFuncion(error, 'Falló la IA')).toBe(
      'Faltan configurar los modelos para Evaluador y Redactor.'
    )
  })

  it('si solo hay `error` con texto, usa ese', async () => {
    const error = errorHttpDeFuncion(
      JSON.stringify({
        error: 'No tienes una API Key de OpenRouter configurada. Ve a Configuración.',
      })
    )

    expect(await mensajeDeErrorDeFuncion(error, 'Falló la IA')).toBe(
      'No tienes una API Key de OpenRouter configurada. Ve a Configuración.'
    )
  })

  it('⊥ devuelve NUNCA la constante de supabase-js', async () => {
    // Es el punto entero: ese texto en un toast rojo ⊥ le dice nada al usuario.
    const error = errorHttpDeFuncion('{}')
    expect(await mensajeDeErrorDeFuncion(error, 'Falló la IA')).toBe('Falló la IA')
  })

  it('un HTML de gateway ⊥ se muestra: cae al fallback', async () => {
    const error = errorHttpDeFuncion('<html><body>502 Bad Gateway</body></html>', 'text/html')
    expect(await mensajeDeErrorDeFuncion(error, 'Falló la IA')).toBe('Falló la IA')
  })

  it('un texto plano corto sí sirve', async () => {
    const error = errorHttpDeFuncion('Timeout del proveedor', 'text/plain')
    expect(await mensajeDeErrorDeFuncion(error, 'Falló la IA')).toBe('Timeout del proveedor')
  })

  it('recorta lo muy largo', async () => {
    const error = errorHttpDeFuncion(JSON.stringify({ message: 'x'.repeat(1000) }))
    expect((await mensajeDeErrorDeFuncion(error, 'Falló la IA')).length).toBe(300)
  })

  it('un error comun sin `context` conserva su mensaje', async () => {
    // El timeout local, por ejemplo: ⊥ pasa por la red y su mensaje ya es el bueno.
    const error = new Error('La IA tardó demasiado en responder.')
    expect(await mensajeDeErrorDeFuncion(error, 'Falló la IA')).toBe(
      'La IA tardó demasiado en responder.'
    )
  })

  it('⊥ tira si el cuerpo ya fue consumido', async () => {
    const error = errorHttpDeFuncion(JSON.stringify({ message: 'algo' }))
    await error.context.text() // alguien lo leyó antes
    await expect(mensajeDeErrorDeFuncion(error, 'Falló la IA')).resolves.toBe('Falló la IA')
  })

  it('tolera null, undefined y objetos raros', async () => {
    for (const raro of [null, undefined, 'string suelto', 42, {}]) {
      expect(await mensajeDeErrorDeFuncion(raro, 'Falló la IA')).toBe('Falló la IA')
    }
  })
})
