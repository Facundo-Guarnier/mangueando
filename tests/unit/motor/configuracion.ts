import type { EntradaSimulador } from '@/motor/simulador'
import type { Supuestos } from '@/motor/supuestos'

/** Configuración inicial del simulador original. */
export const SUPUESTOS: Supuestos = {
  inflacion: 0.02,
  dolarPrecio: 1450,
  dolarVariacion: (1530 / 1450) ** (1 / 3) - 1,
  dolarInflacion: 0.03,
  cuentaTna: 0.2,
  cuentaTope: null,
  plazoFijoTna: 0.27,
  uvaTna: 0.01,
  uvaPlazo: 90,
  uvaVariacion: null,
  prestamoTna: 0.36,
}

export const ENTRADA: EntradaSimulador = {
  capital: 100,
  dias: 90,
  aporte: 0,
  aporteConInflacion: false,
  plazoFijoAcumula: true,
  sistema: 'frances',
  destino: 'cuenta',
  impago: 'ninguno',
  impagoDesde: 2,
  impagoRecupera: 0,
}

export const sup = (o: Partial<Supuestos> = {}): Supuestos => ({ ...SUPUESTOS, ...o })
export const ent = (o: Partial<EntradaSimulador> = {}): EntradaSimulador => ({ ...ENTRADA, ...o })
