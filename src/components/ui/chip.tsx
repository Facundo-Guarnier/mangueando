import * as React from 'react'
import { X } from 'lucide-react'

import { cn } from '@/lib/utils'
import { useTextos } from '@/lib/textos'

type ChipVariant = 'assist' | 'filter' | 'input' | 'suggestion'

type ChipProps = Omit<React.ComponentProps<'button'>, 'children'> & {
  /** assist · filter · input · suggestion (M3). Solo cambia el significado; el aspecto lo da `selected`. */
  variant?: ChipVariant
  /** Seleccionado: `bg-secondary-container`. En `filter` además expone `aria-pressed`. */
  selected?: boolean
  /** Si se pasa, aparece una ✕ (botón aparte) que lo llama. Típico de `input`. */
  onRemove?: () => void
  /** Nombre accesible de la ✕; si el chip es texto se le suma («Quitar» + texto). Default: textos.quitar. */
  removeLabel?: string
  children?: React.ReactNode
}

/**
 * Chip Material 3: 32 px de alto, `rounded-md`, borde `outline-variant` y capa de estado.
 * El `after:` extiende el área táctil a 40 px (mismo criterio que Button `sm`).
 * Seleccionado = `secondary-container`. `className` va al contenedor; `ref`, al botón principal.
 */
function Chip({
  className,
  variant = 'assist',
  selected = false,
  onRemove,
  removeLabel,
  children,
  type = 'button',
  disabled,
  ref,
  ...props
}: ChipProps) {
  const textos = useTextos()
  const etiquetaQuitar = removeLabel ?? textos.quitar
  return (
    <span
      data-slot="chip"
      data-variant={variant}
      className={cn(
        'inline-flex h-8 items-center rounded-md border text-m3-label-lg',
        selected
          ? 'border-transparent bg-secondary-container text-on-secondary-container'
          : 'border-outline-variant bg-transparent text-on-surface-variant',
        disabled && 'opacity-(--md-disabled-content)',
        className
      )}
    >
      <button
        ref={ref}
        type={type}
        disabled={disabled}
        aria-pressed={variant === 'filter' ? selected : undefined}
        data-selected={selected || undefined}
        className={cn(
          'state-layer inline-flex h-full items-center gap-2 rounded-md px-3 transition-colors duration-m3-short ease-m3-standard after:absolute after:inset-x-0 after:-inset-y-1 after:content-[""] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none [&_svg]:size-[18px] [&_svg]:shrink-0',
          onRemove && 'rounded-r-none pr-1'
        )}
        {...props}
      >
        {children}
      </button>
      {onRemove ? (
        <button
          type="button"
          data-slot="chip-remove"
          aria-label={
            typeof children === 'string' ? `${etiquetaQuitar} ${children}` : etiquetaQuitar
          }
          onClick={onRemove}
          disabled={disabled}
          className="state-layer inline-flex h-full items-center rounded-md rounded-l-none px-2 after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none"
        >
          <X className="size-[18px]" aria-hidden="true" />
        </button>
      ) : null}
    </span>
  )
}

export { Chip, type ChipProps, type ChipVariant }
