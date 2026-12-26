import type { LugarDeLaPlata } from '@/motor/cuotas'
import type { SerieId } from '@/motor/simulador'

export const NOMBRE_LUGAR: Record<LugarDeLaPlata, string> = {
  cuenta: 'Cuenta remunerada',
  plazo_fijo: 'Plazo fijo',
  uva: 'Plazo fijo UVA',
  dolar: 'Dólar',
  prestamo: 'Préstamo',
  quieta: 'Sin invertir',
}

/** Cómo se dice adentro de una frase, después de «con la plata». */
export const PLATA_EN: Record<LugarDeLaPlata, string> = {
  cuenta: 'en la cuenta remunerada',
  plazo_fijo: 'en un plazo fijo',
  uva: 'en un plazo fijo UVA',
  dolar: 'en dólares',
  prestamo: 'prestada',
  quieta: 'sin invertir',
}

export const NOMBRE_SERIE: Record<SerieId, string> = {
  cuenta: 'Cuenta remunerada',
  plazo_fijo: 'Plazo fijo',
  uva: 'Plazo fijo UVA',
  dolar: 'Dólar',
  prestamo_reinvertido: 'Préstamo reinvirtiendo',
  prestamo_quieto: 'Préstamo sin reinvertir',
  inflacion: 'Inflación',
}

/** Con artículo, para una frase. */
export const LA_SERIE: Record<SerieId, string> = {
  cuenta: 'la cuenta remunerada',
  plazo_fijo: 'el plazo fijo',
  uva: 'el plazo fijo UVA',
  dolar: 'el dólar',
  prestamo_reinvertido: 'el préstamo reinvirtiendo las cuotas',
  prestamo_quieto: 'el préstamo sin reinvertir las cuotas',
  inflacion: 'la inflación',
}

/** Definidos en `src/styles/series.css`. */
export const COLOR_SERIE: Record<SerieId, string> = {
  cuenta: 'var(--serie-cuenta)',
  plazo_fijo: 'var(--serie-plazo-fijo)',
  uva: 'var(--serie-uva)',
  dolar: 'var(--serie-dolar)',
  prestamo_reinvertido: 'var(--serie-prestamo-reinvertido)',
  prestamo_quieto: 'var(--serie-prestamo-quieto)',
  inflacion: 'var(--serie-inflacion)',
}
