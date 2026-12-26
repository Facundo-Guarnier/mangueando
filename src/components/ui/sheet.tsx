import * as React from 'react'
import * as SheetPrimitive from '@radix-ui/react-dialog'
import { cva, type VariantProps } from 'class-variance-authority'
import { X } from 'lucide-react'

import { useTextos } from '@/lib/textos'
import { cn } from '@/lib/utils'

/**
 * Hoja lateral, superior o inferior sobre el diálogo de Radix: `surface-container-low`,
 * velo `scrim` al 32 % y ✕ de cerrar. La hoja inferior (`side="bottom"`) es el bottom sheet modal
 * de M3: esquinas superiores con la forma `xl` y el asa de arrastre de 32 × 4.
 *
 * Accesibilidad: igual que `dialog`. Radix exige un `SheetTitle` (si no se ve, con
 * `className="sr-only"`) y avisa si falta la descripción; una hoja sin descripción la desactiva
 * con `aria-describedby={undefined}` en `SheetContent`.
 *
 * Teclado en pantalla: las hojas superior e inferior se recortan contra lo visible si la app
 * publica `--alto-visible`; sin esa variable usan `100dvh`.
 */
function Sheet(props: React.ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />
}

function SheetTrigger(props: React.ComponentProps<typeof SheetPrimitive.Trigger>) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose(props: React.ComponentProps<typeof SheetPrimitive.Close>) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetPortal(props: React.ComponentProps<typeof SheetPrimitive.Portal>) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />
}

function SheetOverlay({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Overlay>) {
  return (
    <SheetPrimitive.Overlay
      data-slot="sheet-overlay"
      className={cn(
        'fixed inset-0 z-50 bg-scrim/32 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0',
        className
      )}
      {...props}
    />
  )
}

const sheetVariants = cva(
  'fixed z-50 gap-4 bg-surface-container-low p-[min(1.5rem,8vw)] text-on-surface shadow-m3-1 transition ease-in-out data-[state=closed]:animate-out data-[state=closed]:duration-300 data-[state=open]:animate-in data-[state=open]:duration-500',
  {
    variants: {
      side: {
        top: 'inset-x-0 top-0 max-h-[calc(var(--alto-visible,100dvh)-3rem)] overflow-y-auto rounded-b-2xl data-[state=closed]:slide-out-to-top data-[state=open]:slide-in-from-top',
        bottom:
          'inset-x-0 bottom-0 max-h-[calc(var(--alto-visible,100dvh)-3rem)] overflow-y-auto rounded-t-2xl data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom',
        left: 'inset-y-0 left-0 h-full w-3/4 overflow-y-auto data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left sm:max-w-sm',
        right:
          'inset-y-0 right-0 h-full w-3/4 overflow-y-auto data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right sm:max-w-sm',
      },
    },
    defaultVariants: {
      side: 'right',
    },
  }
)

type SheetContentProps = React.ComponentProps<typeof SheetPrimitive.Content> &
  VariantProps<typeof sheetVariants> & {
    /** Muestra la ✕ de cerrar arriba a la derecha. Por defecto, sí. */
    showCloseButton?: boolean
    /** Nombre accesible de la ✕. Por defecto, el texto `cerrar` del contexto de textos. */
    closeLabel?: string
  }

function SheetContent({
  side = 'right',
  className,
  children,
  showCloseButton = true,
  closeLabel,
  ...props
}: SheetContentProps) {
  const textos = useTextos()
  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Content
        data-slot="sheet-content"
        // El estilo base le reserva al título el lugar de la ✕.
        data-con-cruz={showCloseButton || undefined}
        data-side={side ?? 'right'}
        className={cn(sheetVariants({ side }), className)}
        {...props}
      >
        {side === 'bottom' ? (
          <div
            aria-hidden="true"
            data-slot="drag-handle"
            className="pointer-events-none absolute top-2 left-1/2 h-1 w-8 -translate-x-1/2 rounded-full bg-on-surface-variant/40"
          />
        ) : null}
        {children}
        {showCloseButton ? (
          <SheetPrimitive.Close
            data-slot="sheet-close"
            className="state-layer absolute top-1 right-1 flex size-10 items-center justify-center rounded-full text-on-surface-variant transition-colors duration-m3-short ease-m3-standard focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-hidden disabled:pointer-events-none disabled:opacity-(--md-disabled-content)"
          >
            <X className="size-4" aria-hidden="true" />
            <span className="sr-only">{closeLabel ?? textos.cerrar}</span>
          </SheetPrimitive.Close>
        ) : null}
      </SheetPrimitive.Content>
    </SheetPortal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-header"
      data-estandar={className ? undefined : true}
      className={cn('flex flex-col gap-2 text-center sm:text-left', className)}
      {...props}
    />
  )
}

function SheetFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    />
  )
}

function SheetTitle({ className, ...props }: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      data-estandar={className ? undefined : true}
      className={cn('text-m3-title-lg wrap-break-word text-on-surface', className)}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn('text-m3-body-md text-on-surface-variant', className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetOverlay,
  SheetPortal,
  SheetTitle,
  SheetTrigger,
  sheetVariants,
  type SheetContentProps,
}
