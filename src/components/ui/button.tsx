import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

/**
 * Botón Material 3. Forma pill (`rounded-full`), 40 px de alto y capa de estado (`state-layer`:
 * hover 8 %, foco 10 %, pressed 10 %, según el tema).
 *
 *   default (filled) · tonal · outline (outlined) · text · elevated — los 5 de M3
 *   ghost       — sin equivalente M3: transparente con el color del contenido (íconos, menús)
 *   secondary   — alias de `tonal`, por compatibilidad con la API de shadcn
 *   destructive · link
 *
 * `multilinea` deja que el texto siga en otra línea en lugar de salirse (por defecto va en una sola).
 *
 * Para un enlace: `<Button asChild><a href="…">…</a></Button>` (el componente no conoce el router).
 * Solo roles del tema: sin colores literales ni variante dark (el modo lo resuelve el tema).
 */
const buttonVariants = cva(
  'state-layer inline-flex items-center justify-center gap-2 rounded-full text-m3-label-lg transition-[background-color,box-shadow,color] duration-m3-short ease-m3-standard focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ring-offset-surface disabled:pointer-events-none disabled:opacity-(--md-disabled-content) [&_svg]:pointer-events-none [&_svg]:size-[18px] [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-on-primary hover:shadow-m3-1',
        tonal: 'bg-secondary-container text-on-secondary-container hover:shadow-m3-1',
        secondary: 'bg-secondary-container text-on-secondary-container hover:shadow-m3-1',
        elevated: 'bg-surface-container-low text-primary shadow-m3-1 hover:shadow-m3-2',
        outline: 'border border-outline bg-transparent text-primary',
        text: 'bg-transparent text-primary',
        ghost: 'bg-transparent',
        destructive: 'bg-error text-on-error hover:shadow-m3-1',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-6 py-2',
        // 32 px visuales; el `after:` extiende el área táctil a 40 px (M3: objetivo ≥ 40/48).
        sm: "h-8 px-4 text-m3-label-md after:absolute after:inset-x-0 after:-inset-y-1 after:content-['']",
        lg: 'h-12 px-8',
        icon: 'size-10 p-0',
        'icon-sm': "size-8 p-0 after:absolute after:-inset-1 after:content-['']",
      },
      // Un texto que puede no entrar en una línea (acción larga, letra muy grande): el alto pasa a ser
      // el mínimo y el botón crece. Con texto corto se ve igual.
      multilinea: {
        true: 'h-auto max-w-full text-center wrap-break-word whitespace-normal',
        false: 'whitespace-nowrap',
      },
    },
    compoundVariants: [
      // El relleno que da el alto de cada tamaño con una sola línea (el borde de `outline` va aparte).
      { multilinea: true, size: 'default', class: 'py-2.5' },
      { multilinea: true, size: 'sm', class: 'py-2' },
      { multilinea: true, size: 'lg', class: 'py-3.5' },
      { multilinea: true, variant: 'outline', size: 'default', class: 'py-[calc(0.625rem-1px)]' },
      { multilinea: true, variant: 'outline', size: 'sm', class: 'py-[calc(0.5rem-1px)]' },
      { multilinea: true, variant: 'outline', size: 'lg', class: 'py-[calc(0.875rem-1px)]' },
    ],
    defaultVariants: {
      variant: 'default',
      size: 'default',
      multilinea: false,
    },
  }
)

type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }

function Button({ className, variant, size, multilinea, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button'
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, multilinea, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants, type ButtonProps }
