import {
  argbFromHex,
  Blend,
  blueFromArgb,
  greenFromArgb,
  Hct,
  hexFromArgb,
  MaterialDynamicColors as M,
  redFromArgb,
  SchemeTonalSpot,
  TonalPalette,
} from '@material/material-color-utilities'

/**
 * Tema Material 3 generado en tiempo de ejecución desde una semilla.
 *
 * Es el MISMO algoritmo que `generar-tema.mjs` de la skill material-you (esquema TonalSpot, contraste
 * estándar, colores de estado y `custom` armonizados con la semilla) y la misma lista de roles, así
 * que una semilla da exactamente las mismas variables que el tema estático generado con esa semilla
 * y los mismos `custom` de `tema-m3.json` (si la app los tiene, se pasan en `custom`):
 *
 *   --md-<rol>:           canales HSL sueltos `H S% L%` (los usa el `@theme` del estilo base)
 *   --md-sys-color-<rol>: `hsl(var(--md-<rol>))`, el color listo para CSS a mano
 *
 * Los colores de esta librería (colores de estado y semillas por defecto) van en ARGB porque son
 * DATOS de entrada del algoritmo, no colores de la interfaz: ningún componente los pinta directo.
 */

/** Modo elegido por el usuario. `sistema` sigue `prefers-color-scheme` en vivo. */
export type ModoTema = 'claro' | 'oscuro' | 'sistema'

/** Una semilla que se ofrece en el selector. `semilla` es `#RRGGBB`. */
export interface SemillaTema {
  id: string
  nombre: string
  semilla: string
}

/** Variables de un modo: nombre de la variable CSS → valor. */
export type VariablesTema = Record<string, string>

/** Los 34 roles del contrato, en el orden de `generar-tema.mjs`. */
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

/** Colores de estado estándar (los mismos que `CUSTOM_ESTANDAR` del script), en ARGB. */
const COLORES_ESTADO: Record<string, number> = {
  info: 0xff4c8df6,
  exito: 0xff24db67,
  advertencia: 0xfff2a33a,
  neutro: 0xff8c8f94,
}

/** Semillas que ofrece el selector si la app no pasa las suyas. La primera es la de referencia. */
export const SEMILLAS_PREDETERMINADAS: SemillaTema[] = [
  { id: 'verde', nombre: 'Verde', semilla: hexFromArgb(0xff24db67) },
  { id: 'azul', nombre: 'Azul', semilla: hexFromArgb(0xff3b82f6) },
  { id: 'violeta', nombre: 'Violeta', semilla: hexFromArgb(0xff8b5cf6) },
  { id: 'rojo', nombre: 'Rojo', semilla: hexFromArgb(0xffef4444) },
  { id: 'ambar', nombre: 'Ámbar', semilla: hexFromArgb(0xfff59e0b) },
  { id: 'rosa', nombre: 'Rosa', semilla: hexFromArgb(0xffec4899) },
]

/**
 * Colores `custom` de la app (los de `"custom"` en `tema-m3.json`): nombre → `#RRGGBB`. Se SUMAN a
 * los de estado estándar (y pisan uno si repiten el nombre), igual que en el script.
 */
export type ColoresCustom = Record<string, string>

/** Estado estándar + custom, en el orden del script (`{ ...CUSTOM_ESTANDAR, ...custom }`). */
function coloresTema(custom?: ColoresCustom): Record<string, number> {
  const todos: Record<string, number> = { ...COLORES_ESTADO }
  for (const [n, hex] of Object.entries(custom ?? {})) {
    if (!esSemillaValida(hex)) throw new Error(`Color custom inválido: ${n}=${hex}`)
    todos[n] = argbFromHex(hex)
  }
  return todos
}

/** Nombres de todos los roles que escribe el generador (contrato + estado + custom), sin prefijo. */
export function rolesTema(custom?: ColoresCustom): string[] {
  return [
    ...Object.keys(ROLES),
    ...Object.keys(coloresTema(custom)).flatMap((n) => [
      n,
      `on-${n}`,
      `${n}-container`,
      `on-${n}-container`,
    ]),
  ]
}

/** Los roles del generador sin colores `custom` (contrato + estado estándar). */
export const ROLES_TEMA: string[] = rolesTema()

/** Identifica de qué semilla y `custom` salieron unas variables (para el caché anti-parpadeo). */
export function firmaTema(semilla: string, custom?: ColoresCustom): string {
  const extra = Object.entries(custom ?? {})
    .map(([n, hex]) => `${n}=${hex.toLowerCase()}`)
    .join(',')
  return `${semilla.toLowerCase()}|${extra}`
}

/** `true` si el texto es una semilla válida (`#RRGGBB`). */
export function esSemillaValida(valor: unknown): valor is string {
  return typeof valor === 'string' && /^#[0-9a-fA-F]{6}$/.test(valor)
}

/** ARGB → "H S% L%" (canales sueltos, 1 decimal). Copia literal de `hslCanales` del script. */
function hslCanales(argb: number): string {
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
  const f = (n: number) => Number(n.toFixed(1))
  return `${f(h)} ${f(s * 100)}% ${f(l * 100)}%`
}

/** Color de estado → 4 roles. Piso de croma 36 para que se lea como color, salvo los grises. */
function colorEstado(base: number, semilla: number, oscuro: boolean) {
  const hct = Hct.fromInt(Blend.harmonize(base, semilla))
  const croma = hct.chroma < 12 ? hct.chroma : Math.max(hct.chroma, 36)
  const p = TonalPalette.fromHueAndChroma(hct.hue, croma)
  const t = oscuro ? [80, 20, 30, 90] : [40, 100, 90, 10]
  return { c: p.tone(t[0]), on: p.tone(t[1]), cont: p.tone(t[2]), onCont: p.tone(t[3]) }
}

const cache = new Map<string, VariablesTema>()

/**
 * Las variables `--md-<rol>` (canales HSL) y `--md-sys-color-<rol>` de un modo, para una semilla
 * `#RRGGBB` y los `custom` de la app. Memoriza por semilla, custom y modo. Lanza si la semilla o un
 * custom no son válidos.
 */
export function generarVariablesTema(
  semilla: string,
  oscuro: boolean,
  custom?: ColoresCustom
): VariablesTema {
  if (!esSemillaValida(semilla)) throw new Error(`Semilla inválida: ${semilla}`)
  const clave = `${firmaTema(semilla, custom)}|${oscuro ? 'oscuro' : 'claro'}`
  const previo = cache.get(clave)
  if (previo) return previo

  const argb = argbFromHex(semilla)
  const esquema = new SchemeTonalSpot(Hct.fromInt(argb), oscuro, 0)
  const canales: [string, string][] = Object.entries(ROLES).map(([n, rol]) => [
    n,
    hslCanales(rol.getArgb(esquema)),
  ])
  for (const [n, base] of Object.entries(coloresTema(custom))) {
    const c = colorEstado(base, argb, oscuro)
    canales.push(
      [n, hslCanales(c.c)],
      [`on-${n}`, hslCanales(c.on)],
      [`${n}-container`, hslCanales(c.cont)],
      [`on-${n}-container`, hslCanales(c.onCont)]
    )
  }
  const vars: VariablesTema = {}
  for (const [n, valor] of canales) vars[`--md-${n}`] = valor
  for (const [n] of canales) vars[`--md-sys-color-${n}`] = `hsl(var(--md-${n}))`
  cache.set(clave, vars)
  return vars
}

/** Escribe las variables en el `style` en línea de `elemento` (por defecto, `<html>`). */
export function aplicarVariablesTema(vars: VariablesTema, elemento?: HTMLElement): void {
  const el = elemento ?? document.documentElement
  for (const [nombre, valor] of Object.entries(vars)) el.style.setProperty(nombre, valor)
}

/**
 * Quita del `style` en línea todas las variables que escribe el generador (con los mismos `custom`
 * con que se generaron): vuelve el tema estático.
 */
export function quitarVariablesTema(elemento?: HTMLElement, custom?: ColoresCustom): void {
  const el = elemento ?? document.documentElement
  for (const n of rolesTema(custom)) {
    el.style.removeProperty(`--md-${n}`)
    el.style.removeProperty(`--md-sys-color-${n}`)
  }
}

/** Claves de `localStorage` que usa el proveedor. */
export interface ClavesTema {
  /** Modo elegido (`claro` | `oscuro` | `sistema`). */
  modo: string
  /** Semilla elegida (`#RRGGBB`). */
  semilla: string
  /**
   * Variables ya calculadas de la semilla (`{ firma, claro, oscuro }`), para el script
   * anti-parpadeo. `firma` dice de qué semilla y `custom` salieron (ver `firmaTema`).
   */
  variables: string
}

export const CLAVES_TEMA_PREDETERMINADAS: ClavesTema = {
  modo: 'tema-modo',
  semilla: 'tema-semilla',
  variables: 'tema-variables',
}

/** Opciones del script anti-parpadeo: las MISMAS que recibe `ProveedorTema`. */
export interface OpcionesAntiParpadeo {
  claves?: Partial<ClavesTema>
  modoPorDefecto?: ModoTema
  semillaPorDefecto?: string | null
  custom?: ColoresCustom
}

/**
 * Código de un script para el `<head>` del `index.html` de la app, antes de la hoja de estilos: la
 * primera pintura ya tiene el modo y la semilla elegidos (sin parpadeo). No usa la librería de color:
 *
 * - Pone `.dark` o `.light` en `<html>` según el modo guardado (o el del sistema), igual que el
 *   proveedor.
 * - Copia a `<html>` las variables que el proveedor dejó calculadas en `localStorage`, SOLO si su
 *   firma coincide con la semilla vigente (la guardada o, si no hay, `semillaPorDefecto`) y con los
 *   `custom`. Si la app cambió o quitó su `semillaPorDefecto` en un deploy, el caché viejo se ignora
 *   y la primera pintura es la del tema estático (o la del proveedor al montar).
 *
 * Se le pasan las mismas opciones que al proveedor (`claves`, `modoPorDefecto`, `semillaPorDefecto`,
 * `custom`).
 *
 * Va en un ARCHIVO de `public/`, no en línea: una CSP con `script-src 'self'` no ejecuta scripts en
 * línea, y eso recién se nota en producción. Se guarda la salida de
 * `console.log(scriptAntiParpadeo(opciones))` en `public/tema-inicial.js` y se carga con
 *
 *   <script src="/tema-inicial.js"></script>
 *
 * sin `defer`, `async` ni `type="module"`, que lo correrían después de pintar. Se vuelve a generar si
 * cambian las opciones o la versión de este archivo.
 */
export function scriptAntiParpadeo({
  claves = {},
  modoPorDefecto = 'sistema',
  semillaPorDefecto = null,
  custom,
}: OpcionesAntiParpadeo = {}): string {
  const k = { ...CLAVES_TEMA_PREDETERMINADAS, ...claves }
  const j = JSON.stringify
  const porDefecto = esSemillaValida(semillaPorDefecto) ? semillaPorDefecto : ''
  // La firma de la semilla vigente se arma en el navegador: semilla + el sufijo de los custom.
  const sufijo = firmaTema('', custom)
  return (
    `(function(){try{var s=localStorage,m=s.getItem(${j(k.modo)})||${j(modoPorDefecto)};` +
    `var o=m==='oscuro'||(m==='sistema'&&matchMedia('(prefers-color-scheme: dark)').matches);` +
    `var r=document.documentElement;r.classList.toggle('dark',o);r.classList.toggle('light',!o);` +
    `var e=s.getItem(${j(k.semilla)});if(!/^#[0-9a-fA-F]{6}$/.test(e||''))e=${j(porDefecto)};` +
    `var v=JSON.parse(s.getItem(${j(k.variables)})||'null');` +
    `if(e&&v&&v.firma===e.toLowerCase()+${j(sufijo)}){var x=v[o?'oscuro':'claro']||{};` +
    `for(var n in x)r.style.setProperty(n,x[n])}}catch(z){}})()`
  )
}
