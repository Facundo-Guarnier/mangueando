import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { cva, type VariantProps } from 'class-variance-authority'
import { X } from 'lucide-react'

import { useTextos } from '@/lib/textos'
import { cn } from '@/lib/utils'

/**
 * Diálogo Material 3 (basic dialog): `surface-container-high`, `rounded-2xl` (forma `xl` del
 * tema), padding 24 y `shadow-m3-3`. `variant="fullscreen"` (opcional, pensado para móvil) ocupa
 * toda la pantalla sin esquinas.
 *
 * Accesibilidad: Radix exige un `DialogTitle` (si el título no se ve, va con `className="sr-only"`)
 * y avisa si falta la descripción. Un diálogo sin descripción la desactiva a propósito con
 * `aria-describedby={undefined}` en `DialogContent`.
 *
 * Teclado en pantalla: si la app publica `--alto-visible` y `--desfase-visible` (alto y desfase
 * del viewport visible con el teclado abierto), el diálogo se centra y se recorta contra lo
 * visible. Sin esas variables usa `100dvh` y `0px`, el centrado de siempre.
 *
 * Los márgenes crecen con la letra (`rem`) hasta un tope en `vw`: con letra muy grande en un teléfono
 * angosto, el lugar es para el texto.
 *
 * Alineación (M3): título y texto al inicio y acciones en fila al final, en todos los anchos. Es la
 * del basic dialog de Material 3; el de shadcn centra el título y apila las acciones bajo `sm`. Solo
 * un diálogo con ícono hero centra el título: se pasa `className="items-center text-center"` al
 * `DialogHeader`. Si las acciones no entran en una fila, pasan a la siguiente, alineadas al final.
 */
function Dialog(props: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger(props: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal(props: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose(props: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        'fixed inset-0 z-50 bg-scrim/32 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0',
        className
      )}
      {...props}
    />
  )
}

const dialogContentVariants = cva(
  'fixed z-50 grid gap-4 bg-surface-container-high text-on-surface shadow-m3-3 duration-200 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0',
  {
    variants: {
      variant: {
        // Centrado y tope contra lo VISIBLE: `--alto-visible`/`--desfase-visible` solo existen
        // con el teclado abierto; sin ellas es el centrado de siempre. El tope con scroll evita
        // que un diálogo más alto que lo visible deje sus botones fuera de alcance.
        default:
          'top-[calc(var(--desfase-visible,0px)+var(--alto-visible,100dvh)/2)] left-1/2 max-h-[calc(var(--alto-visible,100dvh)-1rem)] w-[calc(100%-min(2rem,10vw))] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl p-[min(1.5rem,8vw)] data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
        fullscreen:
          'inset-0 h-full w-full max-w-none content-start overflow-y-auto rounded-none p-[min(1.5rem,8vw)]',
      },
    },
    defaultVariants: { variant: 'default' },
  }
)

type DialogContentProps = React.ComponentProps<typeof DialogPrimitive.Content> &
  VariantProps<typeof dialogContentVariants> & {
    /** Clases extra del velo (solo de este diálogo): por ejemplo, oscurecerlo o desenfocarlo más. */
    overlayClassName?: string
    /** Muestra la ✕ de cerrar arriba a la derecha. Por defecto, sí. */
    showCloseButton?: boolean
    /** Nombre accesible de la ✕. Por defecto, el texto `cerrar` del contexto de textos. */
    closeLabel?: string
  }

function DialogContent({
  className,
  overlayClassName,
  children,
  variant,
  showCloseButton = true,
  closeLabel,
  ...props
}: DialogContentProps) {
  const textos = useTextos()
  return (
    <DialogPortal>
      <DialogOverlay className={overlayClassName} />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        // El estilo base le reserva al título el lugar de la ✕, si ni él ni su encabezado llevan `className`.
        data-con-cruz={showCloseButton || undefined}
        data-variant={variant ?? 'default'}
        className={cn(dialogContentVariants({ variant }), className)}
        {...props}
      >
        {children}
        {showCloseButton ? (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            className="state-layer absolute top-3 right-3 flex size-10 items-center justify-center rounded-full text-on-surface-variant transition-colors duration-m3-short ease-m3-standard focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-hidden disabled:pointer-events-none disabled:opacity-(--md-disabled-content)"
          >
            <X className="size-4" aria-hidden="true" />
            <span className="sr-only">{closeLabel ?? textos.cerrar}</span>
          </DialogPrimitive.Close>
        ) : null}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-header"
      data-estandar={className ? undefined : true}
      className={cn('flex flex-col gap-1.5 text-start', className)}
      {...props}
    />
  )
}

function DialogFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn('flex flex-row flex-wrap items-center justify-end gap-2', className)}
      {...props}
    />
  )
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      data-estandar={className ? undefined : true}
      className={cn('text-m3-headline-sm wrap-break-word text-on-surface', className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn('text-m3-body-md text-on-surface-variant', className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  dialogContentVariants,
  type DialogContentProps,
}
