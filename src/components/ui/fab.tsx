import * as React from 'react'
import { cva } from 'class-variance-authority'

import { cn } from '@/lib/utils'

/**
 * Floating action button Material 3. Colores `surface` · `primary` · `secondary` · `tertiary`
 * (container + on-container), tamaños `sm` (40) · `default` (56) · `lg` (96). Con `label` es
 * *extended* (56 px de alto). Sin `label`, el `aria-label` es obligatorio por tipos.
 *
 * Forma de la especificación, por los tokens del tema: `sm` = md (12) · `default` y extendido = lg
 * (16) · `lg` = xl (28).
 */
const fabVariants = cva(
  'state-layer inline-flex shrink-0 items-center justify-center gap-2 shadow-m3-3 transition-[background-color,box-shadow] duration-m3-short ease-m3-standard hover:shadow-m3-4 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-(--md-disabled-content) [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      color: {
        surface: 'bg-surface-container-high text-primary',
        primary: 'bg-primary-container text-on-primary-container',
        secondary: 'bg-secondary-container text-on-secondary-container',
        tertiary: 'bg-tertiary-container text-on-tertiary-container',
      },
      // h-*/w-* y no size-*: con `label` el ancho pasa a auto y tailwind-merge resuelve el choque.
      size: {
        sm: 'h-10 w-10 rounded-lg [&_svg]:size-6',
        default: 'h-14 w-14 rounded-xl [&_svg]:size-6',
        lg: 'h-24 w-24 rounded-2xl [&_svg]:size-9',
      },
    },
    defaultVariants: { color: 'primary', size: 'default' },
  }
)

type FabBase = Omit<React.ComponentProps<'button'>, 'aria-label' | 'children' | 'color'> & {
  color?: 'surface' | 'primary' | 'secondary' | 'tertiary'
  size?: 'sm' | 'default' | 'lg'
  /** Ícono (24 px). */
  icon: React.ReactNode
}

type FabProps = FabBase &
  (
    | {
        /** Extended FAB: ícono + texto. */
        label: string
        'aria-label'?: string
      }
    | { label?: undefined; 'aria-label': string }
  )

function Fab({ className, color, size, icon, label, type = 'button', ...props }: FabProps) {
  return (
    <button
      data-slot="fab"
      type={type}
      className={cn(
        fabVariants({ color, size }),
        label && 'h-14 w-auto rounded-xl px-4 text-m3-label-lg',
        className
      )}
      {...props}
    >
      {icon}
      {label ? <span>{label}</span> : null}
    </button>
  )
}

export { Fab, fabVariants, type FabProps }
