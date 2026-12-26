import type { ReactNode } from 'react'
import { tasa30ATna, tnaATasa30 } from '@/motor/tasas'
import { CampoNumero } from './CampoNumero'

interface Props {
  etiqueta: string
  tna: number
  limites: { min: number; max: number }
  como: 'tna' | 'mensual'
  onCambio: (tna: number) => void
  apoyo?: ReactNode
}

/** Una tasa, escrita como TNA o como mensual. Siempre se guarda como TNA. */
export function CampoTasa({ etiqueta, tna, limites, como, onCambio, apoyo }: Props) {
  const mensual = como === 'mensual'
  return (
    <CampoNumero
      key={como}
      etiqueta={`${etiqueta} (${mensual ? '% mensual' : '% TNA'})`}
      tipo="porcentaje"
      valor={mensual ? tnaATasa30(tna) : tna}
      limites={mensual ? { min: tnaATasa30(limites.min), max: tnaATasa30(limites.max) } : limites}
      onCambio={(v) => onCambio(mensual ? tasa30ATna(v) : v)}
      apoyo={apoyo}
    />
  )
}
