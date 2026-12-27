import { useId, type ReactNode } from 'react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'

interface Props<T extends string> {
  etiqueta: string
  /** Solo para el lector de pantalla: el contexto ya lo dice. */
  sinEtiqueta?: boolean
  valor: T
  opciones: readonly { valor: T; texto: ReactNode }[]
  onCambio: (valor: T) => void
  apoyo?: ReactNode
  className?: string
}

/** Elegir una entre pocas opciones. Siempre hay una elegida. */
export function Opciones<T extends string>({
  etiqueta,
  sinEtiqueta = false,
  valor,
  opciones,
  onCambio,
  apoyo,
  className,
}: Props<T>) {
  const id = useId()
  return (
    <div className={cn('grid min-w-0 content-start gap-1.5', className)}>
      <span id={id} className={sinEtiqueta ? 'sr-only' : 'text-m3-label-lg text-on-surface'}>
        {etiqueta}
      </span>
      <ToggleGroup
        type="single"
        variant="segmented"
        aria-labelledby={id}
        value={valor}
        // Radix manda '' al tocar la que ya está elegida.
        onValueChange={(v) => v && onCambio(v as T)}
        className="w-full"
      >
        {opciones.map((o) => (
          <ToggleGroupItem key={o.valor} value={o.valor} className="min-w-0 flex-1 px-2">
            <span className="truncate">{o.texto}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {apoyo ? <p className="text-m3-body-sm text-on-surface-variant">{apoyo}</p> : null}
    </div>
  )
}
