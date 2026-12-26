import { useCallback } from 'react'
import { useApp } from '@/estado/contexto'
import type { DatosSimulador } from '@/guardado/esquema'
import type { EntradaSimulador } from '@/motor/simulador'

/** Los datos del simulador y cómo cambiarlos. */
export function useSimulador() {
  const { datos, cambiar } = useApp()
  const cambiarSimulador = useCallback(
    (cambio: (s: DatosSimulador) => DatosSimulador) =>
      cambiar((d) => ({ ...d, simulador: cambio(d.simulador) })),
    [cambiar]
  )
  const poner = useCallback(
    (cambios: Partial<EntradaSimulador>) =>
      cambiarSimulador((s) => ({ ...s, entrada: { ...s.entrada, ...cambios } })),
    [cambiarSimulador]
  )
  return { ...datos.simulador, supuestos: datos.supuestos, cambiarSimulador, poner }
}
