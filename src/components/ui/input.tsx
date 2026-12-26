import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

/**
 * Text field Material 3.
 *   outlined (default) — borde `outline`, foco = borde `primary` con anillo de 1 px, `aria-invalid` = `error`
 *   filled             — `surface-container-highest`, esquinas superiores redondeadas, línea inferior
 * Tamaños: `default` = 40 px (formularios densos) · `lg` = 56 px (M3 estándar).
 * Ojo: `size` NO es el atributo HTML numérico `size`.
 *
 * Fecha y hora (`date`, `time`, `datetime-local`, `month`, `week`) van con `display: block`: con
 * `flex`, Chromium deja el ícono del selector pegado al texto en lugar de en el borde final.
 */
const inputVariants = cva(
  'flex w-full bg-transparent px-4 py-2 text-m3-body-lg text-on-surface transition-[border-color,box-shadow] duration-m3-short ease-m3-standard file:border-0 file:bg-transparent file:text-m3-label-lg file:text-on-surface placeholder:text-on-surface-variant focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-(--md-disabled-content) [&:is([type=date],[type=time],[type=datetime-local],[type=month],[type=week])]:block',
  {
    variants: {
      variant: {
        outlined:
          'rounded-xs border border-outline hover:border-on-surface focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary aria-[invalid=true]:border-error aria-[invalid=true]:focus-visible:ring-error',
        filled:
          'rounded-t-xs rounded-b-none border-0 border-b border-on-surface-variant bg-surface-container-highest hover:bg-surface-container-high focus-visible:border-b-2 focus-visible:border-primary aria-[invalid=true]:border-error',
      },
      size: {
        default: 'h-10',
        lg: 'h-14',
      },
    },
    defaultVariants: { variant: 'outlined', size: 'default' },
  }
)

type InputProps = Omit<React.ComponentProps<'input'>, 'size'> & VariantProps<typeof inputVariants>

function Input({ className, type, variant, size, ...props }: InputProps) {
  return (
    <input
      data-slot="input"
      type={type}
      className={cn(inputVariants({ variant, size }), className)}
      {...props}
    />
  )
}

export { Input, inputVariants, type InputProps }
