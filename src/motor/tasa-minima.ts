import { armarCronograma, cobrarCuotas } from './prestamo'
import {
  aporteDelDia,
  cuotasDelPrestamo,
  revisarSimulador,
  type EntradaSimulador,
} from './simulador'
import { DIAS_MES, tnaATasa30 } from './tasas'
import { exigir } from './validacion'

/** Se busca hasta esta TNA (20.000%). Más arriba la tasa existe, pero no dice nada útil. */
export const TNA_MAXIMA_BUSCADA = 200

export type TasaMinima =
  | { estado: 'hay'; tna: number }
  /** Con cualquier tasa se llega, también con 0%. */
  | { estado: 'cualquiera' }
  /** La tasa existe, pero pasa `TNA_MAXIMA_BUSCADA`. */
  | { estado: 'fuera_de_rango' }
  /** El resultado no depende de la tasa: el deudor no paga nunca un interés. */
  | { estado: 'ninguna' }

/** Lo que vale al final el préstamo si las cuotas cobradas quedan quietas. */
function valorFinalQuieto(e: EntradaSimulador, inflacion: number, tna: number): number {
  const tasa30 = tnaATasa30(tna)
  const cuotas = cuotasDelPrestamo(e.dias)
  const cobros = cobrarCuotas(
    e.capital,
    tasa30,
    armarCronograma(e.capital, tasa30, cuotas, e.sistema),
    e
  ).filter((c) => c.dia <= e.dias)
  const ultima = cobros.at(-1)
  const saldo = ultima?.saldo ?? e.capital
  const hayImpago = ultima !== undefined && ultima.estado !== 'pagada'
  const pagaProxima =
    cobros.length < cuotas && !(e.impago === 'total' && cobros.length + 1 >= e.impagoDesde)
  let valor = saldo * (hayImpago ? e.impagoRecupera : 1)
  if (pagaProxima) valor += (saldo * tasa30 * (e.dias % DIAS_MES)) / DIAS_MES
  for (const c of cobros) valor += c.cobrado
  for (let dia = DIAS_MES; dia <= e.dias; dia += DIAS_MES) valor += aporteDelDia(e, inflacion, dia)
  return valor
}

/** TNA mínima para que el préstamo, sin reinvertir las cuotas, termine valiendo al menos `objetivo`. */
export function buscarTasaMinima(
  e: EntradaSimulador,
  inflacion: number,
  objetivo: number
): TasaMinima {
  exigir(revisarSimulador(e))
  const alcanza = (tna: number) => valorFinalQuieto(e, inflacion, tna) >= objetivo
  if (alcanza(0)) return { estado: 'cualquiera' }
  // Sin capital o sin ninguna cuota con interés, el valor es el mismo con cualquier tasa.
  if (e.capital === 0 || valorFinalQuieto(e, inflacion, 1) === valorFinalQuieto(e, inflacion, 0))
    return { estado: 'ninguna' }
  if (!alcanza(TNA_MAXIMA_BUSCADA)) return { estado: 'fuera_de_rango' }
  let bajo = 0
  let alto = 1
  while (!alcanza(alto)) {
    bajo = alto
    alto = Math.min(alto * 2, TNA_MAXIMA_BUSCADA)
  }
  for (let i = 0; i < 50; i++) {
    const medio = (bajo + alto) / 2
    if (alcanza(medio)) alto = medio
    else bajo = medio
  }
  return { estado: 'hay', tna: alto }
}

/** Hacia arriba y con dos decimales de porcentaje: la tasa que se muestra tiene que alcanzar de verdad. */
export const redondearTasaMinima = (tasa: number): number => Math.ceil(tasa * 1e4 - 1e-8) / 1e4
