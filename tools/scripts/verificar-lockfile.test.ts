import { describe, it, expect, afterEach } from 'vitest'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Tests de `tools/scripts/verificar-lockfile.mjs`, corriendo el script de verdad sobre un proyecto de
 * mentira: lo que mira el pre-commit es su código de salida y su salida, ⊥ sus funciones.
 *
 * Lo que más importa es la coherencia: que se ponga en rojo con todo lo que `npm ci` rechaza. Se comparó con
 * `npm ci --dry-run` (npm 11.4.2, 2026-12-31) rompiendo lockfiles reales de cientos de formas; acá queda un
 * caso chico de cada una. Donde el script es más estricto que npm, el test lo dice.
 */

// La raíz se busca hacia arriba: este archivo vive en `tools/scripts/` en la plantilla y en
// `tests/unit/scripts/` en el piloto, y tiene que ser idéntico en los dos lados.
function raizDelRepo() {
  let d = dirname(fileURLToPath(import.meta.url))
  while (!existsSync(join(d, 'package.json'))) {
    const arriba = resolve(d, '..')
    if (arriba === d) throw new Error('⊥ encontré package.json')
    d = arriba
  }
  return d
}
const SCRIPT = join(raizDelRepo(), 'tools/scripts/verificar-lockfile.mjs')

const temporales: string[] = []

afterEach(() => {
  while (temporales.length) rmSync(temporales.pop()!, { recursive: true, force: true })
})

type Deps = Record<string, string>
interface Manifiesto {
  dependencies?: Deps
  devDependencies?: Deps
  optionalDependencies?: Deps
  peerDependencies?: Deps
  overrides?: Record<string, unknown>
  workspaces?: string[]
  name?: string
  version?: string
}
interface Entrada {
  version?: string
  resolved?: string
  integrity?: string
  dependencies?: Deps
  optionalDependencies?: Deps
  peerDependencies?: Deps
  devDependencies?: Deps
  peerDependenciesMeta?: Record<string, { optional: boolean }>
  link?: boolean
  inBundle?: boolean
  bundleDependencies?: string[]
}

/** Un paquete bloqueado con origen y hash en regla: lo que se prueba acá es otra cosa. */
const paquete = (version: string, resto: Entrada = {}): Entrada => ({
  version,
  resolved: `https://registry.npmjs.org/x/-/x-${version}.tgz`,
  integrity: 'sha512-x',
  ...resto,
})

function correr(
  manifiesto: Manifiesto | null,
  paquetes: Record<string, Entrada>,
  {
    raiz = manifiesto ?? {},
    npmrc = '',
    carpetas = {},
  }: { raiz?: Manifiesto; npmrc?: string; carpetas?: Record<string, Manifiesto> } = {}
) {
  const dir = mkdtempSync(join(tmpdir(), 'veriflock-'))
  temporales.push(dir)
  if (manifiesto) writeFileSync(join(dir, 'package.json'), JSON.stringify(manifiesto))
  if (npmrc) writeFileSync(join(dir, '.npmrc'), npmrc)
  for (const [carpeta, suyo] of Object.entries(carpetas)) {
    mkdirSync(join(dir, carpeta), { recursive: true })
    writeFileSync(join(dir, carpeta, 'package.json'), JSON.stringify(suyo))
  }
  const { overrides: _sinUsar, ...enLock } = raiz
  writeFileSync(
    join(dir, 'package-lock.json'),
    JSON.stringify({ lockfileVersion: 3, packages: { '': enLock, ...paquetes } })
  )
  const r = spawnSync(process.execPath, [SCRIPT], { cwd: dir, encoding: 'utf8' })
  return { codigo: r.status, salida: r.stdout + r.stderr }
}

/** Un proyecto sano de dos niveles: la app usa `a`, que usa `b`. */
const APP: Manifiesto = { dependencies: { a: '^1.0.0' } }
const sano = () => ({
  'node_modules/a': paquete('1.2.0', { dependencies: { b: '^2.0.0' } }),
  'node_modules/b': paquete('2.1.0'),
})

describe('verificar-lockfile — package.json y lockfile al día', () => {
  it('un lockfile sano da verde y dice cuánto miró', () => {
    const r = correr(APP, sano())
    expect(r.codigo, r.salida).toBe(0)
    expect(r.salida).toContain('2 rangos cumplidos')
  })

  it('package.json pide otra versión que la bloqueada', () => {
    const r = correr({ dependencies: { a: '^2.0.0' } }, sano(), { raiz: APP })
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('a — package.json: ^2.0.0 · lockfile: ^1.0.0')
  })

  it('una dependencia sumada a package.json sin `npm install`', () => {
    const r = correr({ dependencies: { a: '^1.0.0', c: '1.0.0' } }, sano(), { raiz: APP })
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('c — package.json: 1.0.0 · lockfile: ⊥ está')
  })

  // `npm ci` deja pasar este (instala igual), pero el lockfile quedó viejo y el próximo install lo cambia.
  it('una dependencia sacada de package.json que sigue en el lockfile', () => {
    const r = correr({ dependencies: {} }, sano(), { raiz: APP })
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('a — package.json: ⊥ está · lockfile: ^1.0.0')
  })

  it('sin package.json al lado falla: ⊥ se puede comparar', () => {
    const r = correr(null, sano(), { raiz: APP })
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('⊥ puedo leer')
  })
})

describe('verificar-lockfile — cada dependencia contra el rango de quien la usa', () => {
  it('falta una transitiva', () => {
    const r = correr(APP, { 'node_modules/a': sano()['node_modules/a'] })
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('a pide b@^2.0.0 y ⊥ está en el lockfile')
  })

  it('una transitiva fuera de rango', () => {
    const r = correr(APP, { ...sano(), 'node_modules/b': paquete('1.9.0') })
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('a pide b@^2.0.0 y el lockfile trae 1.9.0')
  })

  it('mira la copia anidada, que es la que usa ese paquete, y ⊥ la de arriba', () => {
    const conAnidada = {
      ...sano(),
      'node_modules/b': paquete('1.0.0'),
      'node_modules/a/node_modules/b': paquete('2.1.0'),
    }
    expect(correr(APP, conAnidada).codigo).toBe(0)
  })

  it('una opcional que falta ⊥ es un problema (son las de otro sistema operativo)', () => {
    const r = correr(APP, {
      'node_modules/a': paquete('1.2.0', { optionalDependencies: { fsevents: '~2.3.0' } }),
    })
    expect(r.codigo, r.salida).toBe(0)
  })

  it('lo que ⊥ es un rango se cuenta aparte, ⊥ se da por cumplido', () => {
    const app = { dependencies: { a: 'latest' } }
    const r = correr(app, { 'node_modules/a': paquete('1.2.0') })
    expect(r.codigo, r.salida).toBe(0)
    expect(r.salida).toContain('0 rangos cumplidos (otros 1 ⊥ son un rango')
  })

  it('una opcional del propio package.json que falta: rojo, npm la exige', () => {
    const app = { ...APP, optionalDependencies: { fsevents: '~2.3.0' } }
    expect(correr(app, sano()).codigo).toBe(1)
  })
})

describe('verificar-lockfile — `overrides`: cada regla vale solo en su rama', () => {
  it('manda sobre el rango publicado', () => {
    const app = { ...APP, overrides: { a: { b: '3.0.0' } } }
    const r = correr(app, { ...sano(), 'node_modules/b': paquete('3.0.0') })
    expect(r.codigo, r.salida).toBe(0)
  })

  // El caso real: `react` pisado en una rama dejaba pasar un `react` viejo en toda la app.
  it('un override anidado ⊥ exime a la dependencia directa del mismo nombre', () => {
    const app = { dependencies: { a: '^1.0.0', b: '^2.0.0' }, overrides: { a: { b: '$b' } } }
    const r = correr(app, { ...sano(), 'node_modules/b': paquete('1.0.0') })
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('package.json pide b@^2.0.0 y el lockfile trae 1.0.0')
  })

  it('un override anidado ⊥ exime a otro paquete que pide lo mismo', () => {
    const app = { dependencies: { a: '^1.0.0', c: '1.0.0' }, overrides: { a: { b: '1.0.0' } } }
    const r = correr(app, {
      ...sano(),
      'node_modules/b': paquete('1.0.0'),
      'node_modules/c': paquete('1.0.0', { dependencies: { b: '^2.0.0' } }),
    })
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('c pide b@^2.0.0 y el lockfile trae 1.0.0')
    expect(r.salida).not.toContain('a pide b')
  })

  it('un override vale para todo lo que cuelga de su rama, ⊥ solo para los hijos directos', () => {
    const app = { ...APP, overrides: { a: { c: '1.0.0' } } }
    const paquetes = (c: string) => ({
      ...sano(),
      'node_modules/b': paquete('2.1.0', { dependencies: { c: '^2.0.0' } }),
      'node_modules/c': paquete(c),
    })
    expect(correr(app, paquetes('1.0.0')).codigo).toBe(0)
    expect(correr(app, paquetes('2.0.0')).codigo).toBe(1)
  })

  it('un override simple nuevo que el lockfile ⊥ refleja: rojo', () => {
    const r = correr({ ...APP, overrides: { b: '3.0.0' } }, sano())
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('`overrides` lo lleva a 3.0.0, y el lockfile trae 2.1.0')
  })

  it('un override contra una dependencia directa: rojo (EOVERRIDE)', () => {
    const r = correr({ ...APP, overrides: { a: '1.1.0' } }, sano())
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('package.json pide a@^1.0.0 y `overrides` pide 1.1.0')
  })

  it('`$nombre` toma el rango de package.json, y si ⊥ está ahí es rojo', () => {
    const app = { dependencies: { a: '^1.0.0', b: '3.0.0' }, overrides: { b: '$b' } }
    const con3 = { ...sano(), 'node_modules/b': paquete('3.0.0') }
    expect(correr(app, con3).codigo).toBe(0)
    expect(correr({ ...APP, overrides: { b: '$otro' } }, sano()).salida).toContain('lo ata a $otro')
  })

  it('`nombre@rango` solo toca a quien pide algo de ese rango', () => {
    expect(correr({ ...APP, overrides: { 'b@^1.0.0': '1.0.0' } }, sano()).codigo).toBe(0)
    expect(correr({ ...APP, overrides: { 'b@^2.0.0': '2.0.5' } }, sano()).codigo).toBe(1)
  })
})

describe('verificar-lockfile — origen de los paquetes que ⊥ se bajan por separado', () => {
  const conBundle = (dueno: Entrada) => ({
    'node_modules/a': { ...dueno, dependencies: { b: '^2.0.0' }, bundleDependencies: ['b'] },
    'node_modules/a/node_modules/b': { version: '2.1.0', inBundle: true },
  })

  it('uno `inBundle` queda cubierto por el hash de quien lo trae', () => {
    const r = correr(APP, conBundle(paquete('1.2.0')))
    expect(r.codigo, r.salida).toBe(0)
  })

  it('si quien lo trae ⊥ se puede verificar, se reportan los dos', () => {
    const r = correr(APP, conBundle(paquete('1.2.0', { integrity: undefined })))
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('2 paquete(s) sin `integrity`')
  })

  it('uno `inBundle` suelto, sin nadie que lo traiga: rojo', () => {
    const r = correr(APP, { ...sano(), 'node_modules/b': { version: '2.1.0', inBundle: true } })
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('b — sin `resolved`')
  })
})

describe('verificar-lockfile — workspaces', () => {
  const RAIZ: Manifiesto = { workspaces: ['packages/*'], dependencies: { c: '1.0.0' } }
  const A: Manifiesto = { name: 'a', version: '1.0.0', dependencies: { b: '^2.0.0' } }
  const enLock = () => ({
    'node_modules/a': { resolved: 'packages/a', link: true },
    'node_modules/b': paquete('2.1.0'),
    'node_modules/c': paquete('1.0.0'),
    'packages/a': { version: '1.0.0', dependencies: { b: '^2.0.0' } },
  })
  const carpetas = { 'packages/a': A }

  it('un repo sano da verde: su propio código ⊥ tiene `resolved` ni `integrity`', () => {
    const r = correr(RAIZ, enLock(), { carpetas })
    expect(r.codigo, r.salida).toBe(0)
    expect(r.salida).toContain('2 paquetes')
  })

  it('la misma carpeta sin un link que la señale: rojo', () => {
    const { 'node_modules/a': _sinLink, ...resto } = enLock()
    const r = correr({ dependencies: { c: '1.0.0' } }, resto)
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('packages/a — sin `resolved`')
  })

  it('un link a una carpeta que ⊥ está en el lockfile: rojo', () => {
    const { 'packages/a': _sinCarpeta, ...resto } = enLock()
    const r = correr(RAIZ, resto, { carpetas })
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('a — enlaza a packages/a')
  })

  it('un workspace nuevo sin `npm install`: rojo, salvo que un patrón lo excluya', () => {
    const conOtro = { ...carpetas, 'packages/z': { name: 'z', version: '1.0.0' } }
    const r = correr(RAIZ, enLock(), { carpetas: conOtro })
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('z — workspace en packages/z')
    const excluido = { ...RAIZ, workspaces: ['packages/*', '!packages/z'] }
    expect(correr(excluido, enLock(), { carpetas: conOtro }).codigo).toBe(0)
  })

  it('el package.json de un workspace cambió sin `npm install`: rojo', () => {
    const cambiado = { 'packages/a': { ...A, dependencies: { b: '^3.0.0' } } }
    const r = correr(RAIZ, enLock(), { carpetas: cambiado })
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('b — packages/a/package.json: ^3.0.0 · lockfile: ^2.0.0')
  })

  it('una dependencia de un workspace fuera de rango: rojo', () => {
    const r = correr(RAIZ, { ...enLock(), 'node_modules/b': paquete('1.0.0') }, { carpetas })
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('packages/a pide b@^2.0.0 y el lockfile trae 1.0.0')
  })
})

describe('verificar-lockfile — más estricto que `npm ci`, a propósito', () => {
  // `npm ci` instala lo mismo; el próximo `npm install` reescribe el lockfile adentro de otro cambio.
  it('un rango ampliado en package.json que lo bloqueado todavía cumple: rojo', () => {
    const r = correr({ dependencies: { a: '>=1.0.0' } }, sano(), { raiz: APP })
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('a — package.json: >=1.0.0 · lockfile: ^1.0.0')
  })
})

describe('verificar-lockfile — peers: rojo solo donde `npm ci` frena', () => {
  const conPeer = (react: string, meta = {}) =>
    paquete('1.2.0', { peerDependencies: { react }, peerDependenciesMeta: meta })
  const CON_REACT: Manifiesto = { dependencies: { a: '^1.0.0', react: '19.0.0' } }

  it('falta un peer obligatorio: rojo', () => {
    const r = correr(APP, { 'node_modules/a': conPeer('^19.0.0') })
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('a pide react@^19.0.0 y ⊥ está en el lockfile')
  })

  it('falta un peer opcional: verde', () => {
    const r = correr(APP, { 'node_modules/a': conPeer('^19.0.0', { react: { optional: true } }) })
    expect(r.codigo, r.salida).toBe(0)
  })

  it('una dependencia directa con el peer fuera de rango: rojo (ERESOLVE)', () => {
    const paquetes = {
      'node_modules/a': conPeer('^18.0.0'),
      'node_modules/react': paquete('19.0.0'),
    }
    const r = correr(CON_REACT, paquetes)
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('a pide react@^18.0.0 y el lockfile trae 19.0.0')
  })

  // Medido en repos sanos (`react-inspector`, que llega de rebote y declara hasta React 18): `npm ci` instala.
  it('una indirecta con el peer fuera de rango: verde, pero se lista', () => {
    const r = correr(CON_REACT, {
      'node_modules/a': paquete('1.2.0', { dependencies: { b: '^2.0.0' } }),
      'node_modules/b': paquete('2.1.0', { peerDependencies: { react: '^18.0.0' } }),
      'node_modules/react': paquete('19.0.0'),
    })
    expect(r.codigo, r.salida).toBe(0)
    expect(r.salida).toContain('b pide react@^18.0.0 y el lockfile trae 19.0.0')
  })

  // `npm ci` cambiaría la copia sin romper a nadie: `c` puede quedarse con la suya adentro.
  it('una indirecta con el peer fuera de rango que se puede arreglar: rojo', () => {
    const r = correr(APP, {
      'node_modules/a': paquete('1.2.0', { dependencies: { b: '^2.0.0', c: '1.0.0' } }),
      'node_modules/b': paquete('2.1.0', { peerDependencies: { react: '^18.0.0' } }),
      'node_modules/c': paquete('1.0.0', { dependencies: { react: '19.0.0' } }),
      'node_modules/react': paquete('19.0.0'),
    })
    expect(r.codigo).toBe(1)
    expect(r.salida).toContain('b pide react@^18.0.0 y el lockfile trae 19.0.0')
  })

  it('con `legacy-peer-deps` los peers ⊥ se miran, igual que en npm', () => {
    const paquetes = { 'node_modules/a': conPeer('^19.0.0') }
    expect(correr(APP, paquetes, { npmrc: 'legacy-peer-deps=true\n' }).codigo).toBe(0)
  })
})

/**
 * El lector de rangos es propio (`semver` ⊥ está garantizado). Se comparó con el `semver` que trae npm
 * sobre los rangos de 25 lockfiles: 51.384 comparaciones. Acá quedan los casos que distinguen reglas.
 */
describe('verificar-lockfile — rangos de semver', () => {
  const CASOS: [rango: string, cumplen: string[], noCumplen: string[]][] = [
    ['^1.2.3', ['1.2.3', '1.9.0'], ['1.2.2', '2.0.0', '2.0.0-alpha', '1.3.0-rc.1']],
    ['^0.2.3', ['0.2.9'], ['0.3.0', '0.2.2']],
    ['^0.0.3', ['0.0.3'], ['0.0.4']],
    ['~1.2.3', ['1.2.9'], ['1.3.0']],
    ['~1', ['1.9.0'], ['2.0.0']],
    ['1.x', ['1.0.0', '1.9.0'], ['2.0.0']],
    ['>1.2', ['1.3.0'], ['1.2.9']],
    ['<=1.2', ['1.2.9'], ['1.3.0']],
    ['>= 1.2.3 < 2', ['1.5.0'], ['2.0.0', '1.0.0']],
    ['1.2.3 - 2', ['2.9.0'], ['3.0.0', '1.2.2']],
    ['^18.0.0 || ^19.0.0', ['18.3.1', '19.1.0'], ['17.0.2', '20.0.0']],
    ['>=3 || insiders', ['3.0.0'], ['2.0.0']],
    ['^1.0.0-rc.2', ['1.0.0-rc.10', '1.0.0'], ['1.0.0-rc.1', '1.0.0-beta.9']],
    ['1.2.3', ['1.2.3', '1.2.3+build.5'], ['1.2.4']],
    ['npm:otro@^1.0.0', ['1.4.0'], ['2.0.0']],
    ['*', ['0.0.1', '1.0.0-rc.1'], []],
  ]

  it('separa lo que cumple de lo que ⊥', () => {
    const app: Manifiesto = { dependencies: {} }
    const paquetes: Record<string, Entrada> = {}
    const malos: string[] = []
    CASOS.forEach(([rango, cumplen, noCumplen], i) => {
      ;[...cumplen, ...noCumplen].forEach((version, j) => {
        const nombre = `caso-${i}-${j}`
        app.dependencies![nombre] = rango
        paquetes[`node_modules/${nombre}`] = paquete(version)
        if (noCumplen.includes(version)) malos.push(`${rango} con ${version}`)
      })
    })

    // El script corta la lista en 20 ∴ se corre de a tandas para ver todos los rechazos.
    const nombres = Object.keys(app.dependencies!)
    const rechazados: string[] = []
    for (let i = 0; i < nombres.length; i += 20) {
      const tanda = nombres.slice(i, i + 20)
      const r = correr(
        { dependencies: Object.fromEntries(tanda.map((n) => [n, app.dependencies![n]])) },
        Object.fromEntries(tanda.map((n) => [`node_modules/${n}`, paquetes[`node_modules/${n}`]]))
      )
      for (const m of r.salida.matchAll(/pide caso-\d+-\d+@(.+) y el lockfile trae (\S+)/g))
        rechazados.push(`${m[1]} con ${m[2]}`)
    }
    expect(rechazados.sort()).toEqual(malos.sort())
  })
})
