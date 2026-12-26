import { Eye, EyeOff } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { COLOR_SERIE, NOMBRE_SERIE } from '@/lib/alternativas'
import { cn } from '@/lib/utils'
import type { SerieId } from '@/motor/simulador'

interface Props {
  id: SerieId
  valor: string
  /** Contra lo puesto. La inflación no lleva: no es una alternativa. */
  ganancia?: { texto: string; signo: -1 | 0 | 1 }
  nota: string
  esMayor: boolean
  visible: boolean
  onAlternar: () => void
}

/** El resultado de una alternativa. Es también el interruptor y la referencia de su curva. */
export function TarjetaSerie({ id, valor, ganancia, nota, esMayor, visible, onAlternar }: Props) {
  const Ojo = visible ? Eye : EyeOff
  return (
    <button
      type="button"
      aria-pressed={visible}
      onClick={onAlternar}
      className={cn(
        'state-layer grid min-w-0 grid-cols-1 content-start gap-1 rounded-md bg-surface-container-highest p-3 text-left focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-hidden',
        !visible && 'bg-surface-container'
      )}
    >
      <span className="flex items-start gap-2 text-m3-label-lg text-on-surface">
        <span
          aria-hidden="true"
          className={cn(
            'mt-2 w-4 shrink-0 border-t-3',
            id === 'inflacion' && 'border-dashed',
            !visible && 'opacity-40'
          )}
          style={{ borderColor: COLOR_SERIE[id] }}
        />
        <span className="min-w-0 flex-1">{NOMBRE_SERIE[id]}</span>
        <Ojo aria-hidden="true" className="size-4 shrink-0 text-on-surface-variant" />
      </span>
      <span className="text-m3-title-md wrap-anywhere text-on-surface tabular-nums">{valor}</span>
      {ganancia ? (
        <span
          className={cn(
            'text-m3-body-sm wrap-anywhere tabular-nums',
            ganancia.signo > 0 && 'text-estado-exito',
            ganancia.signo < 0 && 'text-error',
            ganancia.signo === 0 && 'text-on-surface-variant'
          )}
        >
          {ganancia.texto}
        </span>
      ) : null}
      <span className="text-m3-body-sm text-on-surface-variant">{nota}</span>
      {esMayor ? <Badge className="justify-self-start">Mayor</Badge> : null}
    </button>
  )
}
