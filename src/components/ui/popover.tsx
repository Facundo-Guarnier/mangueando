import * as React from 'react'
import * as PopoverPrimitive from '@radix-ui/react-popover'

import { cn } from '@/lib/utils'

/**
 * Popover sobre Radix: un panel chico anclado a su disparador, con contenido propio (un filtro, un
 * detalle, un campo). Superficie `surface-container-high`, forma `lg` y `shadow-m3-2`.
 *
 * Cuál usar: una lista de acciones es un `dropdown-menu`; un texto de ayuda, un `tooltip`; algo que
 * hay que resolver antes de seguir, un `dialog`.
 *
 * Accesibilidad: es un `dialog` no modal y necesita nombre. `PopoverTitle` y `PopoverDescription` lo
 * nombran y lo describen solos; sin título a la vista va `aria-label` en `PopoverContent`. Al abrir,
 * el foco entra al panel; Escape o un clic afuera lo cierran, y con Escape vuelve al disparador.
 *
 * Ubicación: entra siempre en la pantalla, a 8 px del borde como mínimo. Si con `side` y `align` no
 * entra, se corre o abre del otro lado, y si es muy alto se desplaza por dentro.
 *
 * La versión de `@radix-ui/react-popover` es la que comparte `@radix-ui/react-dismissable-layer` con
 * los demás ítems. Con otra hay dos pilas de capas, y dentro de un diálogo Escape cierra los dos.
 */
function Popover(props: React.ComponentProps<typeof PopoverPrimitive.Root>) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />
}

function PopoverTrigger(props: React.ComponentProps<typeof PopoverPrimitive.Trigger>) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

/** Ancla el panel a otro elemento que no es el disparador (por ejemplo, el campo entero). */
function PopoverAnchor(props: React.ComponentProps<typeof PopoverPrimitive.Anchor>) {
  return <PopoverPrimitive.Anchor data-slot="popover-anchor" {...props} />
}

function PopoverClose(props: React.ComponentProps<typeof PopoverPrimitive.Close>) {
  return <PopoverPrimitive.Close data-slot="popover-close" {...props} />
}

function PopoverContent({
  className,
  align = 'center',
  sideOffset = 8,
  collisionPadding = 8,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        className={cn(
          'z-50 flex max-h-(--radix-popover-content-available-height) w-72 max-w-(--radix-popover-content-available-width) origin-(--radix-popover-content-transform-origin) flex-col gap-4 overflow-y-auto rounded-lg bg-surface-container-high p-4 text-m3-body-md text-on-surface shadow-m3-2 focus-visible:outline-hidden data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2',
          className
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  )
}

/** Agrupa título y descripción. */
function PopoverHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="popover-header" className={cn('flex flex-col gap-1', className)} {...props} />
  )
}

function PopoverTitle({
  className,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Title>) {
  return (
    <PopoverPrimitive.Title
      data-slot="popover-title"
      className={cn('text-m3-title-sm text-on-surface', className)}
      {...props}
    />
  )
}

function PopoverDescription({
  className,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Description>) {
  return (
    <PopoverPrimitive.Description
      data-slot="popover-description"
      className={cn('text-m3-body-md text-on-surface-variant', className)}
      {...props}
    />
  )
}

export {
  Popover,
  PopoverAnchor,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
}
