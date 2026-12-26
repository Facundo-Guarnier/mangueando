import * as React from 'react'
import * as SwitchPrimitive from '@radix-ui/react-switch'

import { cn } from '@/lib/utils'

/**
 * Switch Material 3: track 52×32 pill. Apagado = `surface-container-highest` + borde `outline`,
 * encendido = `primary`. El thumb pasa de 16 a 24 px al marcar. Área táctil de 40 px.
 *
 * El thumb se mueve con `translate-x-*`, que en Tailwind 4 escribe la propiedad `translate` (no
 * `transform`): la transición tiene que nombrar `translate`, o la perilla salta sin animar.
 */
function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        'peer relative inline-flex h-8 w-13 after:absolute after:inset-x-0 after:-inset-y-1 after:content-[""] shrink-0 cursor-pointer items-center rounded-full border-2 border-outline bg-surface-container-highest transition-colors duration-m3-short ease-m3-standard focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ring-offset-surface disabled:cursor-not-allowed disabled:opacity-(--md-disabled-content) data-[state=checked]:border-primary data-[state=checked]:bg-primary',
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block size-4 translate-x-2 rounded-full bg-outline transition-[translate,width,height,background-color] duration-m3-short ease-m3-emphasized data-[state=checked]:size-6 data-[state=checked]:translate-x-5.5 data-[state=checked]:bg-on-primary" />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
