import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { useTextos } from '@/lib/textos'
import { cn } from '@/lib/utils'

/**
 * Aviso en línea (no es un diálogo ni un toast): superficie tonal con ícono opcional a la
 * izquierda, título y descripción.
 *
 *   default     — `surface-container-high` (información neutra)
 *   destructive — `error-container` (un error que el usuario tiene que ver)
 *
 * El ícono va como primer hijo directo (`<Alert><Info />…`): se posiciona solo y corre el texto.
 * Un `AlertTitle` sin hijos deja un título oculto para lectores de pantalla (texto `alerta` del
 * contexto de textos), para que la región no quede sin nombre.
 */
const alertVariants = cva(
  'relative w-full rounded-lg p-4 text-m3-body-md [&>svg]:absolute [&>svg]:top-4 [&>svg]:left-4 [&>svg+div]:-translate-y-[3px] [&>svg~*]:pl-7',
  {
    variants: {
      variant: {
        default: 'bg-surface-container-high text-on-surface [&>svg]:text-on-surface',
        destructive: 'bg-error-container text-on-error-container [&>svg]:text-on-error-container',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

type AlertProps = React.ComponentProps<'div'> & VariantProps<typeof alertVariants>

function Alert({ className, variant, ...props }: AlertProps) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  )
}

function AlertTitle({ className, children, ...props }: React.ComponentProps<'h5'>) {
  const textos = useTextos()
  return (
    <h5 data-slot="alert-title" className={cn('mb-1 text-m3-title-sm', className)} {...props}>
      {children ?? <span className="sr-only">{textos.alerta}</span>}
    </h5>
  )
}

function AlertDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-description"
      className={cn('text-m3-body-md [&_p]:leading-relaxed', className)}
      {...props}
    />
  )
}

export { Alert, AlertTitle, AlertDescription, alertVariants, type AlertProps }
