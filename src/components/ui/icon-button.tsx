import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

/**
 * Icon button Material 3: 40x40, círculo, ícono de 24. Variantes `standard` · `filled` · `tonal` ·
 * `outlined`. Toggle opcional: si se pasa `selected` (boolean) el botón expone `aria-pressed` y
 * cambia de color. `aria-label` es OBLIGATORIO por tipos (solo tiene ícono). Para un enlace:
 * `<IconButton asChild aria-label="…"><a href="…"><Icono /></a></IconButton>`.
 */
const iconButtonVariants = cva(
  'state-layer inline-flex size-10 shrink-0 items-center justify-center rounded-full transition-[background-color,color] duration-m3-short ease-m3-standard focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-(--md-disabled-content) [&_svg]:pointer-events-none [&_svg]:size-6 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        standard: 'bg-transparent text-on-surface-variant data-[selected=true]:text-primary',
        filled:
          'bg-primary text-on-primary data-[selected=false]:bg-surface-container-highest data-[selected=false]:text-primary',
        tonal:
          'bg-secondary-container text-on-secondary-container data-[selected=false]:bg-surface-container-highest data-[selected=false]:text-on-surface-variant',
        outlined:
          'border border-outline bg-transparent text-on-surface-variant data-[selected=true]:border-transparent data-[selected=true]:bg-inverse-surface data-[selected=true]:text-inverse-on-surface',
      },
    },
    defaultVariants: { variant: 'standard' },
  }
)

type IconButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof iconButtonVariants> & {
    /** Nombre accesible. Obligatorio: el botón no tiene texto visible. */
    'aria-label': string
    /** Si es boolean, el botón es un toggle (`aria-pressed`). */
    selected?: boolean
    asChild?: boolean
  }

function IconButton({
  className,
  variant,
  selected,
  asChild = false,
  type,
  ...props
}: IconButtonProps) {
  const Comp = asChild ? Slot : 'button'
  const esToggle = selected !== undefined
  return (
    <Comp
      data-slot="icon-button"
      type={asChild ? undefined : (type ?? 'button')}
      aria-pressed={esToggle ? selected : undefined}
      data-selected={esToggle ? String(selected) : undefined}
      className={cn(iconButtonVariants({ variant }), className)}
      {...props}
    />
  )
}

export { IconButton, iconButtonVariants, type IconButtonProps }
