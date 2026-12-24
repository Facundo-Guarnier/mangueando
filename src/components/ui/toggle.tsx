import * as React from 'react'
import * as TogglePrimitive from '@radix-ui/react-toggle'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

/**
 * Toggle Material 3. Activo = `secondary-container`.
 *   default / outline — botón suelto o chip de filtro (`outline` = borde `outline-variant`, 32 px con size sm)
 *   segmented         — segmento de un *segmented button* (lo usa `ToggleGroup variant="segmented"`)
 */
const toggleVariants = cva(
  'state-layer inline-flex items-center justify-center gap-2 whitespace-nowrap text-m3-label-lg transition-colors duration-m3-short ease-m3-standard focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-(--md-disabled-content) data-[state=on]:bg-secondary-container data-[state=on]:text-on-secondary-container [&_svg]:size-[18px] [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'rounded-full bg-transparent text-on-surface-variant',
        outline:
          'rounded-md border border-outline-variant bg-transparent text-on-surface-variant data-[state=on]:border-transparent',
        segmented:
          // Anillo (y contorno, en alto contraste) por dentro y con la curva del grupo, que recorta lo que sobresale.
          'rounded-none border-0 border-l border-outline bg-transparent text-on-surface first:rounded-l-[inherit] first:border-l-0 last:rounded-r-[inherit] focus-visible:ring-inset forced-colors:focus-visible:-outline-offset-2',
      },
      size: {
        default: 'h-10 px-3',
        sm: "relative h-8 px-3 text-m3-label-md after:absolute after:inset-x-0 after:-inset-y-1 after:content-['']",
        lg: 'h-12 px-5',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
)

function Toggle({
  className,
  variant,
  size,
  ...props
}: React.ComponentProps<typeof TogglePrimitive.Root> & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive.Root
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Toggle, toggleVariants }
