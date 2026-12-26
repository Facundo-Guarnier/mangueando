/** Un dato que falta o está mal da un error, nunca un resultado plausible. */

export type MotivoProblema = 'falta' | 'menor' | 'mayor' | 'entero' | 'no_permitido' | 'desborde'

export interface Problema {
  campo: string
  motivo: MotivoProblema
  /** El límite que no se respetó, si lo hay. */
  limite?: number
}

export class EntradaInvalida extends Error {
  readonly problemas: Problema[]
  constructor(problemas: Problema[]) {
    super(`Entrada inválida: ${problemas.map((p) => `${p.campo} (${p.motivo})`).join(', ')}`)
    this.name = 'EntradaInvalida'
    this.problemas = problemas
  }
}

export function revisarNumero(
  campo: string,
  valor: unknown,
  { min, max, entero = false }: { min: number; max: number; entero?: boolean }
): Problema[] {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return [{ campo, motivo: 'falta' }]
  if (valor < min) return [{ campo, motivo: 'menor', limite: min }]
  if (valor > max) return [{ campo, motivo: 'mayor', limite: max }]
  if (entero && !Number.isInteger(valor)) return [{ campo, motivo: 'entero' }]
  return []
}

export function exigir(problemas: Problema[]): void {
  if (problemas.length > 0) throw new EntradaInvalida(problemas)
}
