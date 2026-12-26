/** Los números como se escriben y se leen en Argentina: coma decimal y punto de miles. */

export type TipoNumero = 'pesos' | 'porcentaje' | 'entero'

const pesos = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 })
const centavos = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const hastaDos = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 })
const entero = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 })

const sinMenosCero = (n: number): number => (Object.is(n, -0) ? 0 : n)
/** Que `-0,3` pesos no se muestre como `-0`. */
const redondear = (n: number, decimales: number): number =>
  sinMenosCero(Number(n.toFixed(decimales)))

/** Con centavos solo si el monto es chico: ahí son lo que distingue una alternativa de otra. */
export function formatearPesos(n: number, simbolo = '$'): string {
  const chico = Math.abs(n) < 1000
  const valor = redondear(n, chico ? 2 : 0)
  const signo = valor < 0 ? '−' : ''
  // Espacio duro: el símbolo no puede quedar solo al final de una línea.
  return `${signo}${simbolo}\u00a0${(chico ? centavos : pesos).format(Math.abs(valor))}`
}

/** Un precio unitario, con sus centavos: el del dólar. */
export const formatearPrecio = (n: number): string => `$\u00a0${hastaDos.format(n)}`

export const formatearDolares = (n: number): string => formatearPesos(n, 'US$')

/** `0.205` → `20,5%`. */
export function formatearPorcentaje(fraccion: number): string {
  const valor = redondear(fraccion * 100, 2)
  return `${valor < 0 ? '−' : ''}${hastaDos.format(Math.abs(valor))}%`
}

/** Con `+` o `−` adelante, para ganancias y pérdidas. */
export const conSigno = (texto: string, n: number): string =>
  texto.startsWith('−') || n <= 0 ? texto : `+${texto}`

/** Cómo queda escrito un valor adentro de un campo, sin símbolo. */
export function escribirNumero(n: number, tipo: TipoNumero): string {
  return (tipo === 'entero' ? entero : hastaDos).format(sinMenosCero(n))
}

/**
 * Lee lo que se escribió. `null` si no es un número.
 *
 * Con un solo separador seguido de tres cifras (`1.450`) se entiende miles en un monto y decimal en un porcentaje: nadie
 * escribe milésimos de peso, ni una tasa de mil por ciento con punto de miles.
 */
export function leerNumero(texto: string, tipo: TipoNumero): number | null {
  let limpio = texto
    .replace(/[\s$%]/g, '')
    .replace(/^US/i, '')
    .replace('−', '-')
  if (!/^-?[\d.,]*\d[.,]?$/.test(limpio)) return null
  const negativo = limpio.startsWith('-')
  limpio = limpio.replace('-', '')

  const separadores = limpio.match(/[.,]/g) ?? []
  const ultimo = Math.max(limpio.lastIndexOf('.'), limpio.lastIndexOf(','))
  let normal: string
  if (separadores.length === 0) normal = limpio
  else if (new Set(separadores).size === 2) {
    // Los dos: el último es el decimal, y el otro solo puede separar miles.
    const [enteros, decimales] = [limpio.slice(0, ultimo), limpio.slice(ultimo + 1)]
    if (!/^\d{1,3}([.,]\d{3})+$/.test(enteros) || new Set(enteros.match(/[.,]/g)).size !== 1)
      return null
    if (enteros.includes(limpio[ultimo])) return null
    normal = `${enteros.replace(/[.,]/g, '')}.${decimales}`
  } else if (separadores.length > 1) {
    if (!/^\d{1,3}([.,]\d{3})+$/.test(limpio)) return null
    normal = limpio.replace(/[.,]/g, '')
  } else if (tipo !== 'porcentaje' && /^[1-9]\d{0,2}[.,]\d{3}$/.test(limpio)) {
    normal = limpio.replace(/[.,]/, '')
  } else normal = limpio.replace(',', '.')

  const n = Number(normal)
  return Number.isFinite(n) ? sinMenosCero(negativo ? -n : n) : null
}
