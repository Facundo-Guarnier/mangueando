import type { Datos } from './esquema'

/** Con lo que arranca la app: los valores del simulador original, salvo el capital. */
export const DATOS_INICIALES: Datos = {
  version: 1,
  supuestos: {
    inflacion: 0.02,
    dolarPrecio: 1450,
    // La que llevaba de $1.450 a $1.530 en 90 días.
    dolarVariacion: (1530 / 1450) ** (1 / 3) - 1,
    dolarInflacion: 0.03,
    cuentaTna: 0.2,
    cuentaTope: null,
    plazoFijoTna: 0.27,
    uvaTna: 0.01,
    uvaPlazo: 90,
    uvaVariacion: null,
    prestamoTna: 0.36,
  },
  origenes: { inflacion: { tipo: 'inicial' }, dolarPrecio: { tipo: 'inicial' } },
  tasasComo: 'tna',
  simulador: {
    entrada: {
      // El original usa $100: en dólares son centavos y todo se ve como 0,07.
      capital: 100_000,
      dias: 90,
      aporte: 0,
      aporteConInflacion: false,
      plazoFijoAcumula: true,
      sistema: 'frances',
      destino: 'cuenta',
      impago: 'ninguno',
      impagoDesde: 2,
      impagoRecupera: 0,
    },
    vista: 'nominal',
    medida: 'capital',
    ocultas: [],
  },
  cuotas: {
    contado: null,
    cuotas: 12,
    carga: 'importe',
    monto: null,
    diasPrimera: 30,
    activas: ['cuenta', 'plazo_fijo'],
  },
  escenarios: [],
}

/** El de `docs/dominio.md`. Con solo la cuenta activa, las dos lecturas se contradicen. */
export const COMPRA_DE_EJEMPLO = {
  contado: 885_000,
  cuotas: 12,
  carga: 'total',
  monto: 1_000_000,
  diasPrimera: 30,
} as const
