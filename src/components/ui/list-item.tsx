import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'

import { cn } from '@/lib/utils'

type ListItemProps = Omit<React.HTMLAttributes<HTMLElement>, 'title'> & {
  ref?: React.Ref<HTMLElement>
  /** Texto principal (headline, `body-lg`). */
  headline: React.ReactNode
  /** Texto de apoyo (`body-md on-surface-variant`). Una o varias líneas. */
  supporting?: React.ReactNode
  /** Líneas de texto: define la altura mínima (1 = 56 px · 2 = 72 px · 3 = 88 px). Default: 2 si hay `supporting`, si no 1. */
  lines?: 1 | 2 | 3
  /** Slot inicial (ícono, avatar, checkbox). */
  leading?: React.ReactNode
  /**
   * Slot final (metadato, ícono). No debe ser interactivo (botón, switch, enlace) si el ítem lo
   * es: el ítem es un `<button>` y anidar controles interactivos es HTML inválido y rompe el
   * foco y el lector de pantalla.
   */
  trailing?: React.ReactNode
  /** Resalta el ítem con `secondary-container`. Expone `data-selected`. */
  selected?: boolean
  /** Interactivo: se renderiza como `<button>` (o el hijo con `asChild`) con capa de estado y foco visible. */
  interactive?: boolean
  asChild?: boolean
}

const alturas = { 1: 'min-h-14', 2: 'min-h-18', 3: 'min-h-22' } as const

/**
 * List item Material 3 (1/2/3 líneas: 56/72/88 px). `leading` y `trailing` son slots.
 * Es interactivo si recibe `onClick`, `interactive` o `asChild`. Con `asChild` el hijo se vuelve
 * la fila (un enlace: `<ListItem asChild headline="…"><a href="…" /></ListItem>`) y el componente
 * le inyecta el contenido; el estado activo se pasa con `selected`.
 */
function ListItem({
  headline,
  supporting,
  lines,
  leading,
  trailing,
  selected,
  interactive,
  asChild = false,
  className,
  onClick,
  children,
  ...props
}: ListItemProps) {
  const esInteractivo = interactive ?? (onClick !== undefined || asChild)
  const nLineas = lines ?? (supporting ? 2 : 1)
  const Comp: React.ElementType = asChild ? Slot : esInteractivo ? 'button' : 'div'
  const contenido = (
    <>
      {leading && (
        <span className="flex shrink-0 items-center text-on-surface-variant">{leading}</span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-m3-body-lg">{headline}</span>
        {supporting && (
          <span
            className={cn(
              'text-m3-body-md text-on-surface-variant',
              nLineas === 3 ? 'line-clamp-2' : 'truncate'
            )}
          >
            {supporting}
          </span>
        )}
      </span>
      {trailing && (
        <span className="flex shrink-0 items-center text-m3-label-sm text-on-surface-variant">
          {trailing}
        </span>
      )}
    </>
  )
  return (
    <Comp
      data-slot="list-item"
      data-selected={selected ? 'true' : undefined}
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-4 px-4 py-2 text-left',
        alturas[nLineas],
        selected
          ? 'bg-secondary-container text-on-secondary-container'
          : 'bg-transparent text-on-surface',
        esInteractivo &&
          'state-layer cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary',
        className
      )}
      {...(esInteractivo && !asChild ? { type: 'button' } : {})}
      {...props}
    >
      {asChild
        ? React.isValidElement(children)
          ? React.cloneElement(children as React.ReactElement<{ children?: React.ReactNode }>, {
              children: contenido,
            })
          : null
        : contenido}
    </Comp>
  )
}

export { ListItem, type ListItemProps }
