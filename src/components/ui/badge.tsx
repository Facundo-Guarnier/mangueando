import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

/**
 * Badge Material 3 (etiqueta pequeña): pill con `label-sm` y colores por rol de contenedor.
 *   default = primary-container · secondary = secondary-container · destructive = error-container
 *   outline = solo borde
 * Estados, con el par de contenedor de su rol: info · exito · advertencia · error (el mismo aspecto
 * que `destructive`). Si el tema no define info, éxito o advertencia, el estilo base los deriva de
 * los roles obligatorios. El color no alcanza para dar el estado: el texto tiene que decirlo.
 */
const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-m3-label-sm transition-colors duration-m3-short ease-m3-standard focus:outline-hidden focus:ring-2 focus:ring-primary focus:ring-offset-2 ring-offset-surface',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary-container text-on-primary-container',
        secondary: 'border-transparent bg-secondary-container text-on-secondary-container',
        destructive: 'border-transparent bg-error-container text-on-error-container',
        outline: 'border-outline text-on-surface',
        info: 'border-transparent bg-estado-info-container text-estado-on-info-container',
        exito: 'border-transparent bg-estado-exito-container text-estado-on-exito-container',
        advertencia:
          'border-transparent bg-estado-advertencia-container text-estado-on-advertencia-container',
        error: 'border-transparent bg-error-container text-on-error-container',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

type BadgeProps = React.ComponentProps<'div'> & VariantProps<typeof badgeVariants>

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants, type BadgeProps }
