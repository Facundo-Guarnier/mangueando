import type { DatosBcra } from '@/datos/bcra'
import type {
  Datos,
  DatosCuotas,
  DatosSimulador,
  Escenario,
  SupuestoPrecargable,
} from '@/guardado/esquema'
import { importeDesdeTotal, LIMITES_COMPRA, type EntradaCompra } from '@/motor/cuotas'
import type { Supuestos } from '@/motor/supuestos'

/** Cambios sobre los datos guardados, sin React: reciben unos y devuelven otros. */

/** Lo que se escribe a mano deja de seguir al BCRA. */
export function cambiarSupuestos(d: Datos, cambios: Partial<Supuestos>): Datos {
  const origenes = { ...d.origenes }
  for (const campo of ['inflacion', 'dolarPrecio'] as const)
    if (cambios[campo] !== undefined) origenes[campo] = { tipo: 'manual' }
  return { ...d, supuestos: { ...d.supuestos, ...cambios }, origenes }
}

const datoDe = (b: DatosBcra, campo: SupuestoPrecargable) =>
  campo === 'inflacion' ? b.inflacionEsperada : b.dolar

/** Vuelve un valor al dato del BCRA, aunque se haya escrito a mano: lo pide el usuario. */
export function usarDatoBcra(d: Datos, b: DatosBcra, campo: SupuestoPrecargable): Datos {
  const { valor, fecha } = datoDe(b, campo)
  return {
    ...d,
    supuestos: { ...d.supuestos, [campo]: valor },
    origenes: { ...d.origenes, [campo]: { tipo: 'bcra', fecha } },
  }
}

/** Pone los datos nuevos solo donde nadie escribió. Devuelve el mismo objeto si no cambia nada. */
export function aplicarBcra(d: Datos, b: DatosBcra): Datos {
  let nuevo = d
  for (const campo of ['inflacion', 'dolarPrecio'] as const) {
    if (nuevo.origenes[campo].tipo === 'manual') continue
    const { valor, fecha } = datoDe(b, campo)
    const origen = nuevo.origenes[campo]
    if (origen.tipo === 'bcra' && origen.fecha === fecha && nuevo.supuestos[campo] === valor)
      continue
    nuevo = usarDatoBcra(nuevo, b, campo)
  }
  return nuevo
}

export function crearEscenario(
  d: Datos,
  herramienta: Escenario['herramienta'],
  base: { id: string; nombre: string; creado: string }
): Escenario {
  const comun = { ...base, supuestos: d.supuestos }
  return herramienta === 'cuotas'
    ? { ...comun, herramienta, datos: d.cuotas }
    : { ...comun, herramienta, datos: d.simulador }
}

/** Los supuestos del escenario quedan como escritos a mano: si no, el próximo dato del BCRA cambiaría el resultado. */
export function abrirEscenario(d: Datos, e: Escenario): Datos {
  return {
    ...d,
    supuestos: e.supuestos,
    origenes: { inflacion: { tipo: 'manual' }, dolarPrecio: { tipo: 'manual' } },
    ...(e.herramienta === 'cuotas' ? { cuotas: e.datos } : { simulador: e.datos }),
  }
}

/** Pasa de cargar cada cuota a cargar el total, o al revés, sin cambiar la compra. */
export function cambiarCarga(c: DatosCuotas, carga: DatosCuotas['carga']): DatosCuotas {
  if (carga === c.carga) return c
  if (c.monto === null) return { ...c, carga }
  const monto = carga === 'total' ? c.monto * c.cuotas : importeDesdeTotal(c.monto, c.cuotas)
  // Fuera de los límites no se podría volver a leer lo guardado.
  const { min, max } = LIMITES_COMPRA.importeCuota
  return { ...c, carga, monto: monto >= min && monto <= max ? monto : null }
}

/** `null` mientras falte un precio. */
export function armarCompra(c: DatosCuotas): EntradaCompra | null {
  if (c.contado === null || c.monto === null) return null
  return {
    contado: c.contado,
    cuotas: c.cuotas,
    importeCuota: c.carga === 'total' ? importeDesdeTotal(c.monto, c.cuotas) : c.monto,
    diasPrimera: c.diasPrimera,
  }
}

export function alternarSerie(s: DatosSimulador, id: DatosSimulador['ocultas'][number]) {
  const ocultas = s.ocultas.includes(id) ? s.ocultas.filter((o) => o !== id) : [...s.ocultas, id]
  return { ...s, ocultas }
}
