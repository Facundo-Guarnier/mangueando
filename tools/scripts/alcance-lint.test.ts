import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * El alcance del lint es POSITIVO, y este test es lo que lo sostiene.
 *
 * `eslint .` es una definición negativa: se lintea todo salvo lo ignorado ∴ **cada carpeta nueva
 * entra sola al alcance**, sin que nadie lo decida — y una carpeta muerta se sigue linteando por
 * inercia. Nombrar las carpetas invierte eso: sumar una es una decisión.
 *
 * El precio de invertirlo es el modo de falla opuesto, y es peor: una carpeta nueva **deja de
 * linteárse en silencio**. Nada falla, nada avisa; simplemente ese código ⊥ se revisa nunca.
 * Este test es el que cobra ese precio: si aparece una carpeta con código y ⊥ está ni en el
 * alcance ni en los `ignores`, falla nombrándola.
 *
 * ⚠️ Antes de cambiar el script, **medir**: correr `eslint . -f json` y el alcance positivo, y
 * comparar las listas de archivos. En el piloto dieron **idénticas** (245 archivos) ∴ el cambio
 * ⊥ tocó qué se lintea, solo quién lo decide. Si dan distinto, la diferencia es lo que estás
 * dejando de revisar sin haberlo decidido.
 */

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

const EXTENSIONES = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']

/**
 * ⊥ son código del repo: dependencias, salidas de build, config de editores y carpetas de docs.
 * ⚠️ Esta lista es la parte a ajustar por repo — de más, tapa carpetas que sí habría que lintear.
 */
const NUNCA = new Set([
  'node_modules',
  '.git',
  'dist',
  'coverage',
  'playwright-report',
  'test-results',
  '.lighthouseci',
  'android',
  'ios',
  '.husky',
  '.vscode',
  '.github',
  'docs',
  'plans',
  'issues',
  '.agents',
  '.claude',
  '.codex',
  '.cursor',
  '.kiro',
  '.trae',
])

function tieneCodigo(dir: string, profundidad = 0): boolean {
  if (profundidad > 3) return false
  for (const entrada of readdirSync(dir, { withFileTypes: true })) {
    if (entrada.isFile() && EXTENSIONES.some((e) => entrada.name.endsWith(e))) return true
    if (entrada.isDirectory() && !NUNCA.has(entrada.name)) {
      if (tieneCodigo(join(dir, entrada.name), profundidad + 1)) return true
    }
  }
  return false
}

/** Las rutas que nombra el script `lint` de package.json. */
function alcanceDelLint(): string[] {
  const pkg = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8')) as {
    scripts: Record<string, string>
  }
  const script = pkg.scripts.lint
  expect(script, 'no hay script `lint` en package.json').toBeTruthy()
  expect(
    script.trim(),
    '`eslint .` es alcance negativo: cada carpeta nueva entra sola. Nombrar las carpetas.'
  ).not.toBe('eslint .')

  return script
    .replace(/^eslint\s+/, '')
    .split(/\s+/)
    .map((t) => t.replace(/^"|"$/g, ''))
    .filter((t) => !t.startsWith('-'))
}

describe('Alcance del lint', () => {
  it('toda carpeta con código está en el alcance o en los ignores', () => {
    const alcance = alcanceDelLint()
    const ignorados = new Set(
      (
        readFileSync(join(raiz, 'eslint.config.base.js'), 'utf8').match(
          /ignores:\s*\[([\s\S]*?)\]/
        )?.[1] ?? ''
      )
        .split(',')
        .map(
          (s) =>
            s
              .trim()
              .replace(/^['"]|['"],?$/g, '')
              .split('/')[0]
        )
        .filter(Boolean)
    )

    const afuera = readdirSync(raiz, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !NUNCA.has(e.name) && !ignorados.has(e.name))
      .filter((e) => !alcance.some((ruta) => ruta === e.name || ruta.startsWith(`${e.name}/`)))
      .filter((e) => tieneCodigo(join(raiz, e.name)))
      .map((e) => e.name)

    expect(
      afuera,
      `Estas carpetas tienen código y ⊥ las lintea nadie: ${afuera.join(', ')}. ` +
        `O entran al script \`lint\` de package.json, o van a los \`ignores\` de ` +
        `eslint.config.base.js. Quedarse afuera en silencio es el precio del alcance positivo, ` +
        `y es justo lo que este test ⊥ deja pasar.`
    ).toEqual([])
  })

  it('las rutas que nombra el alcance existen', () => {
    // Una ruta que ⊥ existe hace que el lint pase por vacío sobre ella, sin decir nada.
    const inexistentes = alcanceDelLint()
      .filter((ruta) => !ruta.includes('*'))
      .filter((ruta) => !existsSync(join(raiz, ruta)))

    expect(
      inexistentes,
      `El script lint nombra rutas que ⊥ existen: ${inexistentes.join(', ')}`
    ).toEqual([])
  })
})
