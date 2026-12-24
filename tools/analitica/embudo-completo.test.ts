import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { MapaDeEventos } from '@/analitica/eventos'

/**
 * Un evento declarado y **⊥ emitido** ⊥ da error: produce un embudo que lee **0% de conversión**
 * en ese paso, y eso se interpreta como un problema de producto — "los usuarios abandonan acá" —
 * cuando en realidad ⊥ hay instrumentación.
 *
 * Es el mismo patrón que Sonar reportando 0% de cobertura sin fallar: **un número falso es peor
 * que ningún número**, porque se actúa sobre él.
 *
 * ∴ este test ⊥ verifica que los eventos lleguen (eso pide un backend). Verifica que **cada evento
 * declarado tenga al menos un `capturar()` en el código**.
 */

function archivosFuente(dir: string, acc: string[] = []): string[] {
  for (const entrada of readdirSync(dir)) {
    const ruta = join(dir, entrada)
    if (statSync(ruta).isDirectory()) {
      if (entrada === 'analitica') continue // la capa misma ⊥ cuenta como call site
      archivosFuente(ruta, acc)
    } else if (/\.(ts|tsx)$/.test(entrada)) {
      acc.push(ruta)
    }
  }
  return acc
}

/**
 * ⚠️ Los comentarios se sacan ANTES de buscar.
 *
 * La primera versión de este test ⊥ lo hacía, y al comentar un `capturar()` para probarlo
 * **seguía pasando**: el texto seguía estando en el archivo. O sea que verificaba que la línea
 * estuviera ESCRITA, ⊥ que se ejecutara — justo el agujero que venía a tapar.
 */
function sinComentarios(codigo: string): string {
  // `replace` con /g y ⊥ `replaceAll`: el `lib` de tsconfig.test es ES2020 y ⊥ lo incluye.
  // Corre igual en Node, pero el gate typechequea con ese config y lo corta — bien cortado.
  return codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
}

const fuente = archivosFuente('src')
  .map((f) => sinComentarios(readFileSync(f, 'utf8')))
  .join('\n')

const emitidos = new Set([...fuente.matchAll(/capturar\(\s*'([a-z_]+)'/g)].map((m) => m[1]))

// Las claves del mapa, en runtime: se listan a mano porque un `type` ⊥ existe al ejecutar.
const DECLARADOS: Array<keyof MapaDeEventos> = [
  // [COMPLETAR POR PROYECTO] — mismas claves que MapaDeEventos
  'item_creado',
  'accion_de_valor_completada',
]

describe('embudo', () => {
  it('todos los eventos declarados se emiten en algún lado', () => {
    const sinEmitir = DECLARADOS.filter((e) => !emitidos.has(e))
    expect(sinEmitir).toEqual([])
  })

  it('⊥ se emite ningún evento que ⊥ esté declarado', () => {
    // Un `capturar('evento_viejo')` que sobrevive a un renombre manda datos que nadie lee.
    const fantasmas = [...emitidos].filter((e) => !DECLARADOS.includes(e as keyof MapaDeEventos))
    expect(fantasmas).toEqual([])
  })

  it('la acción de valor está instrumentada', () => {
    // Sin ella el embudo ⊥ tiene final ∴ ⊥ responde nada.
    expect(emitidos.has('accion_de_valor_completada')).toBe(true)
  })
})
