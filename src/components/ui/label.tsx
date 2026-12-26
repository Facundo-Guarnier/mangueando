import * as React from 'react'
import * as LabelPrimitive from '@radix-ui/react-label'

import { cn } from '@/lib/utils'

/**
 * Etiqueta de campo Material 3: `body-sm` en `on-surface-variant`. Si el control vecino es un
 * `peer` deshabilitado, la etiqueta se atenúa.
 */
function Label({ className, ...props }: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        'text-m3-body-sm leading-none text-on-surface-variant peer-disabled:cursor-not-allowed peer-disabled:opacity-(--md-disabled-content)',
        className
      )}
      {...props}
    />
  )
}

export { Label }
