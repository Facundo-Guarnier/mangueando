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

const contarSinPuntos = (texto: string): number => texto.replaceAll('.', '').length

/** `1234567` → `1.234.567`. Sin expresión regular: la que mira hasta el final tarda de más con muchas cifras. */
const conPuntosDeMiles = (cifras: string): string =>
  Array.from(cifras, (c, i) => (i > 0 && (cifras.length - i) % 3 === 0 ? `.${c}` : c)).join('')

/**
 * Pone los puntos de miles mientras se escribe un monto. `cursor` es dónde quedó el cursor en `nuevo`, y vuelve corrido
 * para seguir al lado de la misma cifra. Lo que no parece un número queda como está, para que el campo marque el error.
 *
 * Los puntos de `anterior` los puso esta función: borrar una cifra de `1.450` deja `145`, no `1,45`. Un punto recién
 * escrito es la coma decimal, salvo que lo sigan tres cifras (`100.000` tecleado con su punto).
 */
export function agruparAlEscribir(
  nuevo: string,
  anterior: string,
  cursor: number
): { texto: string; cursor: number } {
  const igual = { texto: nuevo, cursor }
  const tope = Math.min(nuevo.length, anterior.length)
  let inicio = 0
  while (inicio < tope && nuevo[inicio] === anterior[inicio]) inicio++
  let fin = 0
  while (fin < tope - inicio && nuevo.at(-1 - fin) === anterior.at(-1 - fin)) fin++
  const agregado = nuevo.slice(inicio, nuevo.length - fin)

  if (agregado.length > 1 && /[.,]/.test(agregado)) {
    // Pegado con sus propios separadores: se lee entero, con las mismas reglas que al calcular.
    const n = leerNumero(nuevo, 'pesos')
    if (n === null) return igual
    const texto = escribirNumero(n, 'pesos')
    return { texto, cursor: texto.length }
  }

  let marcado = nuevo
  if (agregado === '.' || agregado === ',') {
    const yaTiene = anterior.includes(',')
    marcado = nuevo.slice(0, inicio) + (yaTiene ? '' : ',') + nuevo.slice(inicio + 1)
    if (yaTiene) cursor -= 1
  }
  const antes = contarSinPuntos(marcado.slice(0, cursor))
  let limpio = marcado.replaceAll('.', '')
  let corrido = antes
  if (agregado !== '' && /^[1-9]\d*,\d{3}$/.test(limpio)) {
    if (antes > limpio.indexOf(',')) corrido -= 1
    limpio = limpio.replace(',', '')
  }
  const partes = /^(-?)(\d*)(,\d*)?$/.exec(limpio)
  if (!partes) return igual
  const [, signo, enteros, decimales = ''] = partes
  // Con un cero adelante (`1.000` sin su `1`) agrupar cambiaría lo que se lee: `0.100` es un decimal.
  const agrupados = /^0\d/.test(enteros) ? enteros : conPuntosDeMiles(enteros)
  const texto = signo + agrupados + decimales

  let posicion = 0
  let vistos = 0
  while (vistos < corrido) {
    if (texto[posicion] !== '.') vistos++
    posicion++
  }
  return { texto, cursor: posicion }
}
