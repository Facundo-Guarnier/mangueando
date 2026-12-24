#!/usr/bin/env node
/**
 * Genera el tema Material 3 (roles tonales, claro + oscuro) desde UNA semilla.
 * Mismo algoritmo que Flutter (`ColorScheme.fromSeed`) y Material Web: esquema TonalSpot,
 * contraste estándar, `@material/material-color-utilities`.
 *
 *   node <skill>/scripts/generar-tema.mjs            # lee tema-m3.json y escribe el CSS
 *   node <skill>/scripts/generar-tema.mjs --check    # sale con 1 si el CSS versionado está desactualizado
 *   node <skill>/scripts/generar-tema.mjs --semilla '#24DB67' --salida src/styles/tema-m3.css
 *
 * Config (`tema-m3.json` en la raíz del repo, se versiona; la CLI la pisa):
 *   {
 *     "semilla": "#24DB67",
 *     "salida": "src/styles/tema-m3.css",
 *     "oscuro": "clase",                       // "clase" (.dark) | "media" (prefers-color-scheme) | "ambos"
 *     "colorScheme": true,                     // opcional, default true: emite `color-scheme` (ver abajo)
 *     "custom": { "violeta": "#8B5CF6" }       // se SUMAN a los de estado estándar
 *   }
 *
 * `colorScheme` (true | false, default true): emite `color-scheme: light` / `dark` junto a cada modo, así los
 * controles nativos (slider, checkbox, select), scrollbars y autocompletado siguen el tema. Con `false` no se
 * emite NINGUNA declaración `color-scheme` (en ninguno de los tres modos de "oscuro"). Apagarla es una
 * EXCEPCIÓN: solo si la app ya estiliza esos controles a mano y el color-scheme del navegador los cambiaría.
 *
 * Salida: por cada rol, dos variables con el MISMO nombre en todas las apps:
 *   --md-<rol>:            canales HSL sueltos `H S% L%` → Tailwind: `hsl(var(--md-primary) / .5)`
 *   --md-sys-color-<rol>:  color listo → CSS a mano: `color: var(--md-sys-color-primary)`
 *
 * Requiere `@material/material-color-utilities` instalado en el repo (devDependency).
 * ⚠️ Ese paquete publica ESM con imports internos SIN extensión, que Node ⊥ resuelve. Se registra un
 * hook de resolución que reintenta con `.js`: así corre con Node puro, sin Vite ni bundler.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire, register } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

register(
  'data:text/javascript,' +
    encodeURIComponent(`
export async function resolve(spec, ctx, next) {
  try {
    return await next(spec, ctx)
  } catch (e) {
    if (e?.code === 'ERR_MODULE_NOT_FOUND' && spec.startsWith('.') && !spec.endsWith('.js')) {
      return next(spec + '.js', ctx)
    }
    throw e
  }
}`)
)

const RAIZ = process.cwd()

/** Colores de estado estándar: los mismos nombres en todas las apps. Se armonizan con la semilla. */
const CUSTOM_ESTANDAR = {
  info: '#4C8DF6',
  exito: '#24DB67',
  advertencia: '#F2A33A',
  neutro: '#8C8F94',
}

function leerArgs(argv) {
  const a = { custom: {} }
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i]
    if (k === '--check') a.check = true
    else if (k === '--semilla') a.semilla = argv[++i]
    else if (k === '--salida') a.salida = argv[++i]
    else if (k === '--oscuro') a.oscuro = argv[++i]
    else if (k === '--config') a.config = argv[++i]
    else if (k === '--custom') {
      const [n, hex] = argv[++i].split('=')
      a.custom[n] = hex
    } else {
      console.error(`Argumento desconocido: ${k}`)
      process.exit(2)
    }
  }
  return a
}

const args = leerArgs(process.argv.slice(2))
const rutaConfig = resolve(RAIZ, args.config ?? 'tema-m3.json')
const config = existsSync(rutaConfig) ? JSON.parse(readFileSync(rutaConfig, 'utf8')) : {}
const SEMILLA = args.semilla ?? config.semilla
const SALIDA = resolve(RAIZ, args.salida ?? config.salida ?? 'src/styles/tema-m3.css')
const OSCURO = args.oscuro ?? config.oscuro ?? 'clase'
const COLOR_SCHEME = config.colorScheme ?? true
const CUSTOM = { ...CUSTOM_ESTANDAR, ...(config.custom ?? {}), ...args.custom }

if (!/^#[0-9a-fA-F]{6}$/.test(SEMILLA ?? '')) {
  console.error('Falta la semilla (#RRGGBB): `--semilla` o "semilla" en tema-m3.json.')
  process.exit(2)
}
if (!['clase', 'media', 'ambos'].includes(OSCURO)) {
  console.error('"oscuro" debe ser clase | media | ambos.')
  process.exit(2)
}

if (typeof COLOR_SCHEME !== 'boolean') {
  console.error('"colorScheme" debe ser true | false.')
  process.exit(2)
}

let mcu
try {
  const entrada = createRequire(join(RAIZ, 'package.json')).resolve(
    '@material/material-color-utilities'
  )
  mcu = await import(pathToFileURL(entrada).href)
} catch {
  console.error(
    'Falta `@material/material-color-utilities` en este repo: npm i -D @material/material-color-utilities'
  )
  process.exit(2)
}
const {
  argbFromHex,
  Blend,
  Hct,
  MaterialDynamicColors: M,
  redFromArgb,
  greenFromArgb,
  blueFromArgb,
  SchemeTonalSpot,
  TonalPalette,
} = mcu

const ROLES = {
  primary: M.primary,
  'on-primary': M.onPrimary,
  'primary-container': M.primaryContainer,
  'on-primary-container': M.onPrimaryContainer,
  secondary: M.secondary,
  'on-secondary': M.onSecondary,
  'secondary-container': M.secondaryContainer,
  'on-secondary-container': M.onSecondaryContainer,
  tertiary: M.tertiary,
  'on-tertiary': M.onTertiary,
  'tertiary-container': M.tertiaryContainer,
  'on-tertiary-container': M.onTertiaryContainer,
  error: M.error,
  'on-error': M.onError,
  'error-container': M.errorContainer,
  'on-error-container': M.onErrorContainer,
  surface: M.surface,
  'surface-dim': M.surfaceDim,
  'surface-bright': M.surfaceBright,
  'surface-container-lowest': M.surfaceContainerLowest,
  'surface-container-low': M.surfaceContainerLow,
  'surface-container': M.surfaceContainer,
  'surface-container-high': M.surfaceContainerHigh,
  'surface-container-highest': M.surfaceContainerHighest,
  'on-surface': M.onSurface,
  'surface-variant': M.surfaceVariant,
  'on-surface-variant': M.onSurfaceVariant,
  outline: M.outline,
  'outline-variant': M.outlineVariant,
  'inverse-surface': M.inverseSurface,
  'inverse-on-surface': M.inverseOnSurface,
  'inverse-primary': M.inversePrimary,
  scrim: M.scrim,
  shadow: M.shadow,
}

/** ARGB → "H S% L%" (canales sueltos, 1 decimal). */
function hslCanales(argb) {
  const r = redFromArgb(argb) / 255
  const g = greenFromArgb(argb) / 255
  const b = blueFromArgb(argb) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  let h = 0
  let s = 0
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1))
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  const f = (n) => Number(n.toFixed(1))
  return `${f(h)} ${f(s * 100)}% ${f(l * 100)}%`
}

/** Custom color → 4 roles. Piso de croma 36 para que se lea como color, salvo los grises. */
function customColor(base, semilla, oscuro) {
  const hct = Hct.fromInt(Blend.harmonize(argbFromHex(base), semilla))
  const croma = hct.chroma < 12 ? hct.chroma : Math.max(hct.chroma, 36)
  const p = TonalPalette.fromHueAndChroma(hct.hue, croma)
  const t = oscuro ? [80, 20, 30, 90] : [40, 100, 90, 10]
  return { c: p.tone(t[0]), on: p.tone(t[1]), cont: p.tone(t[2]), onCont: p.tone(t[3]) }
}

function canales(oscuro) {
  const semilla = argbFromHex(SEMILLA)
  const esquema = new SchemeTonalSpot(Hct.fromInt(semilla), oscuro, 0)
  const v = Object.entries(ROLES).map(([n, rol]) => [n, hslCanales(rol.getArgb(esquema))])
  for (const [n, base] of Object.entries(CUSTOM)) {
    const c = customColor(base, semilla, oscuro)
    v.push(
      [n, hslCanales(c.c)],
      [`on-${n}`, hslCanales(c.on)],
      [`${n}-container`, hslCanales(c.cont)],
      [`on-${n}-container`, hslCanales(c.onCont)]
    )
  }
  return v
}

const bloque = (sel, vars, sangria = '') =>
  `${sangria}${sel} {\n${vars.map(([n, x]) => `${sangria}  --md-${n}: ${x};`).join('\n')}\n${sangria}}\n`

function generarCss() {
  const claro = canales(false)
  const oscuro = canales(true)
  const nombres = claro.map(([n]) => n)
  let css =
    `/*\n * GENERADO por la skill material-you (scripts/generar-tema.mjs) — ⊥ editar a mano.\n` +
    ` * Semilla ${SEMILLA}, esquema TonalSpot, contraste estándar. Para cambiarlo: tema-m3.json y regenerar.\n` +
    ` * --md-<rol> = canales HSL (hsl(var(--md-x) / .5)) · --md-sys-color-<rol> = color listo.\n */\n` +
    bloque(':root', claro) +
    '\n'
  if (OSCURO !== 'media') css += bloque('.dark', oscuro) + '\n'
  if (OSCURO !== 'clase') {
    css +=
      '@media (prefers-color-scheme: dark) {\n' +
      (COLOR_SCHEME
        ? bloque(':root:not(.light)', oscuro, '  ').replace('{\n', '{\n    color-scheme: dark;\n')
        : bloque(':root:not(.light)', oscuro, '  ')) +
      '}\n\n'
  }
  css +=
    `:root,\n.dark {\n${COLOR_SCHEME ? '  color-scheme: light;\n' : ''}` +
    nombres.map((n) => `  --md-sys-color-${n}: hsl(var(--md-${n}));`).join('\n') +
    `\n}\n${COLOR_SCHEME ? '.dark {\n  color-scheme: dark;\n}\n' : ''}`
  return css
}

const css = generarCss()
const rel = SALIDA.replace(RAIZ, '').replace(/^[\\/]/, '')
if (args.check) {
  const actual = existsSync(SALIDA) ? readFileSync(SALIDA, 'utf8').replace(/\r\n/g, '\n') : ''
  if (actual !== css) {
    console.error(`${rel} desactualizado: correr generar-tema.mjs sin --check.`)
    process.exitCode = 1
  } else console.log(`${rel} al día.`)
} else {
  mkdirSync(dirname(SALIDA), { recursive: true })
  writeFileSync(SALIDA, css)
  console.log(`Escrito ${rel} (semilla ${SEMILLA}).`)
}
