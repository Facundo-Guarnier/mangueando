import { EntradaInvalida } from '@/motor/validacion'

/** `null` si con esos valores no hay un resultado que se pueda mostrar. Cualquier otro error sigue de largo. */
export function calcularConAviso<T>(calcular: () => T): T | null {
  try {
    return calcular()
  } catch (e) {
    if (e instanceof EntradaInvalida) return null
    throw e
  }
}
