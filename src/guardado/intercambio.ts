import { z } from 'zod'
import { esquemaEscenario, type Escenario } from './esquema'

/** El archivo con el que los escenarios pasan de un dispositivo a otro. */

const VERSION = 1

export function exportarEscenarios(escenarios: Escenario[]): string {
  return JSON.stringify({ app: 'mangueando', version: VERSION, escenarios }, null, 2)
}

export type Importacion = { ok: true; escenarios: Escenario[] } | { ok: false; motivo: string }

const esquemaSobre = z.object({
  app: z.literal('mangueando'),
  version: z.number(),
  escenarios: z.array(z.unknown()),
})

/** Todo o nada: con un solo escenario inválido no se importa ninguno, y se dice cuál es y qué campo falla. */
export function leerArchivo(texto: string): Importacion {
  let contenido: unknown
  try {
    contenido = JSON.parse(texto)
  } catch {
    return { ok: false, motivo: 'El archivo no es un JSON válido.' }
  }
  const sobre = esquemaSobre.safeParse(contenido)
  if (!sobre.success) return { ok: false, motivo: 'El archivo no es de escenarios de Mangueando.' }
  if (sobre.data.version !== VERSION)
    return { ok: false, motivo: 'El archivo es de otra versión de Mangueando. Actualizá la app.' }
  if (sobre.data.escenarios.length === 0)
    return { ok: false, motivo: 'El archivo no tiene ningún escenario.' }

  const escenarios: Escenario[] = []
  for (const [i, crudo] of sobre.data.escenarios.entries()) {
    const leido = esquemaEscenario.safeParse(crudo)
    if (!leido.success) {
      const nombre = z.object({ nombre: z.string() }).safeParse(crudo)
      const cual = nombre.success ? `«${nombre.data.nombre.slice(0, 80)}»` : `número ${i + 1}`
      const campo = leido.error.issues[0].path.join(' → ') || 'el formato'
      return {
        ok: false,
        motivo: `El escenario ${cual} tiene un dato que falta o no es válido: ${campo}.`,
      }
    }
    escenarios.push(leido.data)
  }
  return { ok: true, escenarios }
}

/** Suma los importados sin pisar ninguno. Uno idéntico no se repite; uno con el mismo id pero distinto entra como nuevo. */
export function sumarEscenarios(
  actuales: Escenario[],
  nuevos: Escenario[],
  crearId: () => string
): { escenarios: Escenario[]; sumados: number } {
  const escenarios = [...actuales]
  let sumados = 0
  for (const nuevo of nuevos) {
    const mismo = escenarios.find((e) => e.id === nuevo.id)
    if (mismo && JSON.stringify(mismo) === JSON.stringify(nuevo)) continue
    escenarios.push(mismo ? { ...nuevo, id: crearId() } : nuevo)
    sumados++
  }
  return { escenarios, sumados }
}
