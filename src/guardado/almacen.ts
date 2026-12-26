import { esquemaDatos, type Datos } from './esquema'
import { DATOS_INICIALES } from './iniciales'

/** Única puerta a lo que se guarda en el dispositivo. */
export const CLAVE = 'mangueando:v1'
/** Copia de lo que no se pudo leer: no se borra nada sin que quede acá. */
export const CLAVE_DANADA = 'mangueando:v1:danado'

export type AvisoGuardado = 'danado' | 'sin_acceso' | null

export interface Lectura {
  datos: Datos
  aviso: AvisoGuardado
}

export function interpretarGuardado(texto: string | null): Datos | null {
  if (texto === null) return DATOS_INICIALES
  try {
    const leido = esquemaDatos.safeParse(JSON.parse(texto))
    return leido.success ? leido.data : null
  } catch {
    return null
  }
}

export function leerDatos(): Lectura {
  let texto: string | null
  try {
    texto = localStorage.getItem(CLAVE)
  } catch {
    return { datos: DATOS_INICIALES, aviso: 'sin_acceso' }
  }
  const datos = interpretarGuardado(texto)
  if (datos) return { datos, aviso: null }
  try {
    localStorage.setItem(CLAVE_DANADA, texto ?? '')
  } catch {
    // Sin lugar para la copia: el original sigue en su clave hasta el próximo cambio.
  }
  return { datos: DATOS_INICIALES, aviso: 'danado' }
}

/** `false` si el navegador no deja guardar (sin espacio, o bloqueado). */
export function guardarDatos(datos: Datos): boolean {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(datos))
    return true
  } catch {
    return false
  }
}
