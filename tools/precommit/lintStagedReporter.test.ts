// Fix: removed @ts-nocheck
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { describe, expect, it } from 'vitest'

// La raíz se busca hacia arriba: este archivo vive en `tools/precommit/` en la plantilla y en
// `tests/unit/scripts/` en el piloto, y tiene que ser idéntico en los dos lados. El reporter también
// cambia de lugar: los repos nuevos lo tienen en `tools/precommit/` y los más viejos en `scripts/`.
function raizDelRepo() {
  let d = path.dirname(fileURLToPath(import.meta.url))
  while (!existsSync(path.join(d, 'package.json'))) {
    const arriba = path.resolve(d, '..')
    if (arriba === d) throw new Error('⊥ encontré package.json')
    d = arriba
  }
  return d
}
const REPORTER = ['tools/precommit', 'scripts']
  .map((carpeta) => path.join(raizDelRepo(), carpeta, 'lint-staged-reporter.mjs'))
  .find((ruta) => existsSync(ruta))
if (!REPORTER) throw new Error('⊥ encontré lint-staged-reporter.mjs')

const { extractEslintIssues, formatEslintSummary } = await import(pathToFileURL(REPORTER).href)

const RELATIVE_TARGET = 'src/hooks/useProjectChat.ts'

// ESLint reporta rutas ABSOLUTAS, con los separadores nativos del SO.
// Se deriva de `process.cwd()` en runtime, NO hardcodeada: el reporter corta el prefijo
// comparando contra el cwd, asi que una ruta fija deja de coincidir apenas se mueve o
// renombra el repo (fue el caso) o se corre en otra maquina / en CI Linux.
const ABSOLUTE_TARGET = path.resolve(process.cwd(), RELATIVE_TARGET)

const LINT_STAGED_FAILURE = `\u001b[33m[STARTED]\u001b[39m Backing up original state...
\u001b[31m[FAILED]\u001b[39m \u001b[0;31meslint --fix\u001b[0m \u001b[0;90m[FAILED]\u001b[0m

\u001b[0;31m\u001b[0;31m✖\u001b[0m eslint --fix:\u001b[0m
\u001b[0m\u001b[0m
\u001b[0m\u001b[4m${ABSOLUTE_TARGET}\u001b[24m\u001b[0m
\u001b[0m  \u001b[2m120:32\u001b[22m  \u001b[31merror\u001b[39m  Unexpected any. Specify a different type  \u001b[2m@typescript-eslint/no-explicit-any\u001b[22m\u001b[0m
\u001b[0m  \u001b[2m196:48\u001b[22m  \u001b[31merror\u001b[39m  Unexpected any. Specify a different type  \u001b[2m@typescript-eslint/no-explicit-any\u001b[22m\u001b[0m
\u001b[0m
husky - pre-commit script failed (code 1)
`

describe('lint-staged reporter', () => {
  it('extracts eslint issues with file, location, message, and rule', () => {
    expect(extractEslintIssues(LINT_STAGED_FAILURE)).toEqual([
      {
        file: 'src/hooks/useProjectChat.ts',
        line: 120,
        column: 32,
        severity: 'error',
        message: 'Unexpected any. Specify a different type',
        rule: '@typescript-eslint/no-explicit-any',
      },
      {
        file: 'src/hooks/useProjectChat.ts',
        line: 196,
        column: 48,
        severity: 'error',
        message: 'Unexpected any. Specify a different type',
        rule: '@typescript-eslint/no-explicit-any',
      },
    ])
  })

  it('formats short actionable summary', () => {
    const summary = formatEslintSummary(extractEslintIssues(LINT_STAGED_FAILURE))

    expect(summary).toContain('Pre-Commit: Error')
    expect(summary).toContain('Blocked by ESLint:')
    expect(summary).toContain(
      '- src/hooks/useProjectChat.ts:120:32 @typescript-eslint/no-explicit-any Unexpected any. Specify a different type'
    )
    expect(summary).toContain('Fix listed lines or run ESLint on file and retry commit.')
  })
})
