/**
 * Las fechas de la app. Es el único lugar que construye un `Date` desde un texto: `new Date('2026-08-26')` se lee
 * como medianoche UTC, y al oeste de Greenwich se muestra el día anterior.
 *
 * Hay dos cosas distintas que se suelen confundir:
 * - una **fecha de calendario** (`'2026-08-26'`: columna `date`, `<input type="date">`), que no tiene hora ni zona;
 * - un **instante** (`'2026-08-26T03:00:00Z'`: columna `timestamptz`), que siempre trae su zona.
 *
 * [COMPLETAR POR PROYECTO] Lo que falte (rangos, fechas relativas, otro idioma) se agrega acá, no en cada pantalla.
 */

const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/
const INSTANTE =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}(?::?\d{2})?)$/

/** `'YYYY-MM-DD'` → `Date` al mediodía local de ese día. `null` si no es una fecha que exista. */
export function parsearFecha(texto: string): Date | null {
  const partes = FECHA.exec(texto)
  if (!partes) return null
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])]
  // Al mediodía, un cambio de hora no la corre de día.
  const fecha = new Date(anio, mes - 1, dia, 12)
  // El 31 de febrero no falla: pasa a marzo.
  return fecha.getMonth() === mes - 1 && fecha.getDate() === dia ? fecha : null
}

/** Un `timestamptz` en ISO → `Date`. `null` si no es válido o si no trae zona horaria. */
export function parsearInstante(texto: string): Date | null {
  if (!INSTANTE.test(texto)) return null
  // Postgres puede abreviar la zona (`+00`), y `Date` la pide completa.
  const fecha = new Date(texto.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00'))
  return Number.isNaN(fecha.getTime()) ? null : fecha
}

/** `Date` → `'YYYY-MM-DD'` del día local: para una columna `date` o un `<input type="date">`. */
export function aFechaISO(fecha: Date): string {
  const dos = (n: number) => String(n).padStart(2, '0')
  return `${String(fecha.getFullYear()).padStart(4, '0')}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`
}

/** Hoy, como `'YYYY-MM-DD'` local. */
export function hoy(): string {
  return aFechaISO(new Date())
}

/** Para mostrar: `26/08/2026` por defecto. `opciones` son las de `Intl.DateTimeFormat`. */
export function formatearFecha(
  fecha: Date,
  opciones: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' }
): string {
  return new Intl.DateTimeFormat('es-AR', opciones).format(fecha)
}
