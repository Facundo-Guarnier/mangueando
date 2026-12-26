import type { AlternativaCompra } from '@/motor/cuotas'
import type { Supuestos } from '@/motor/supuestos'
import { tnaATasa30 } from '@/motor/tasas'
import { formatearPesos, formatearPorcentaje, formatearPrecio } from './numeros'

/** La configuración de una alternativa en una línea. */
export function resumirSupuesto(
  id: AlternativaCompra,
  s: Supuestos,
  como: 'tna' | 'mensual'
): string {
  const tasa = (tna: number) =>
    como === 'tna'
      ? `${formatearPorcentaje(tna)} TNA`
      : `${formatearPorcentaje(tnaATasa30(tna))} mensual`
  switch (id) {
    case 'cuenta':
      return s.cuentaTope === null
        ? tasa(s.cuentaTna)
        : `${tasa(s.cuentaTna)}, hasta ${formatearPesos(s.cuentaTope)}`
    case 'plazo_fijo':
      return tasa(s.plazoFijoTna)
    case 'uva':
      return `UVA + ${tasa(s.uvaTna)}, ${s.uvaPlazo} días`
    case 'dolar':
      return `${formatearPrecio(s.dolarPrecio)}, ${formatearPorcentaje(s.dolarVariacion)} por mes`
    case 'prestamo':
      return tasa(s.prestamoTna)
  }
}
