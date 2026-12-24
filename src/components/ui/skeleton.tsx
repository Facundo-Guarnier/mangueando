import * as React from 'react'

import { cn } from '@/lib/utils'

/**
 * Skeleton Material 3: barra `surface-container-highest` (un escalón sobre las superficies que lo
 * contienen) con respiración suave de opacidad (`animate-esqueleto`, 1 → 0.55 → 1) en vez del
 * parpadeo seco de `animate-pulse`. `motion-reduce:animate-none` lo deja quieto si el usuario pidió
 * menos movimiento.
 *
 * Forma: la de la barra que reemplaza (se ajusta con `className`).
 */
function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      className={cn(
        'animate-esqueleto rounded-md bg-surface-container-highest motion-reduce:animate-none',
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
