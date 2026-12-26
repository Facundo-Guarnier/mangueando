import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { useTextos } from '@/lib/textos'
import { cn } from '@/lib/utils'

/**
 * Tarjeta Material 3, forma `rounded-lg` (forma `md` del tema). Variantes: `filled` (default),
 * `tonal`, `elevated` y `outlined`.
 *
 * La superficie se elige por NIVEL: la figura se separa del fondo por tono, no por un borde tenue.
 * - `tonal`: tarjeta que apoya directo sobre el fondo de la página (`surface-container-high`).
 *   Con `interactiva` (tarjeta clickeable) sube un escalón al pasar el mouse (`highest`).
 * - `filled`: tarjeta dentro de un contenedor que ya la agrupa (una columna, un grupo plegable):
 *   `highest`, un escalón sobre el contenedor.
 *
 * Un `CardTitle` sin hijos deja un título oculto para lectores de pantalla (texto `tarjeta` del
 * contexto de textos).
 */
const cardVariants = cva('rounded-lg text-on-surface', {
  variants: {
    variant: {
      filled: 'bg-surface-container-highest',
      tonal: 'bg-surface-container-high',
      elevated: 'bg-surface-container-low shadow-m3-1',
      outlined: 'border border-outline-variant bg-surface',
    },
    interactiva: {
      true: 'transition-colors duration-m3-short ease-m3-standard',
      false: '',
    },
  },
  compoundVariants: [
    { variant: 'tonal', interactiva: true, className: 'hover:bg-surface-container-highest' },
  ],
  defaultVariants: { variant: 'filled', interactiva: false },
})

type CardProps = React.ComponentProps<'div'> & VariantProps<typeof cardVariants>

function Card({ className, variant, interactiva, ...props }: CardProps) {
  return (
    <div
      data-slot="card"
      data-variant={variant ?? 'filled'}
      className={cn(cardVariants({ variant, interactiva }), className)}
      {...props}
    />
  )
}

function CardHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="card-header" className={cn('flex flex-col gap-1 p-4', className)} {...props} />
  )
}

function CardTitle({ className, children, ...props }: React.ComponentProps<'h3'>) {
  const textos = useTextos()
  return (
    <h3 data-slot="card-title" className={cn('text-m3-title-md', className)} {...props}>
      {children ?? <span className="sr-only">{textos.tarjeta}</span>}
    </h3>
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<'p'>) {
  return (
    <p
      data-slot="card-description"
      className={cn('text-m3-body-md text-on-surface-variant', className)}
      {...props}
    />
  )
}

function CardContent({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="card-content" className={cn('p-4 pt-0', className)} {...props} />
}

function CardFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-footer"
      className={cn('flex items-center p-4 pt-0', className)}
      {...props}
    />
  )
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardDescription,
  CardContent,
  cardVariants,
  type CardProps,
}
