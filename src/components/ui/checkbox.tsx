import * as React from 'react'
import * as CheckboxPrimitive from '@radix-ui/react-checkbox'
import { Check } from 'lucide-react'

import { cn } from '@/lib/utils'

/**
 * Envío implícito de HTML: lo hace el primer botón de envío del formulario. Si está deshabilitado o
 * no hay ninguno, Enter no envía.
 */
function enviarImplicito(formulario: HTMLFormElement) {
  const boton = [...formulario.elements].find(
    (el): el is HTMLButtonElement | HTMLInputElement =>
      (el instanceof HTMLButtonElement || el instanceof HTMLInputElement) && el.type === 'submit'
  )
  if (boton && !boton.matches(':disabled')) formulario.requestSubmit(boton)
}

/**
 * Checkbox Material 3: caja de 18 px (`rounded-xs`, borde de 2 px `outline`); marcado = `primary`.
 * El área táctil es de 40 px (el `::after` extendido). Estados: marcado, indeterminado
 * (`checked="indeterminate"`), inválido (`aria-invalid`) y deshabilitado.
 *
 * Enter envía el formulario, como en una casilla nativa, sin cambiar la marca (Radix lo cancela y no
 * hace nada). Un `onKeyDown` que cancele el Enter evita el envío.
 */
function Checkbox({
  className,
  onKeyDown,
  form,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        'group/cb peer relative size-[18px] shrink-0 rounded-xs border-2 border-outline text-on-primary transition-colors duration-m3-short ease-m3-standard after:absolute after:top-1/2 after:left-1/2 after:size-10 after:-translate-x-1/2 after:-translate-y-1/2 after:rounded-full after:content-[""] hover:border-on-surface data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary aria-[invalid=true]:border-error focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ring-offset-surface disabled:cursor-not-allowed disabled:opacity-(--md-disabled-content)',
        className
      )}
      form={form}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        if (event.key !== 'Enter' || event.defaultPrevented) return
        const dueno = form ? document.getElementById(form) : event.currentTarget.form
        if (dueno instanceof HTMLFormElement) enviarImplicito(dueno)
      }}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="flex items-center justify-center text-current"
      >
        <Check
          aria-hidden="true"
          className="size-3.5 group-data-[state=indeterminate]/cb:hidden"
          strokeWidth={3}
        />
        <span
          aria-hidden="true"
          className="hidden h-0.5 w-2.5 rounded-full bg-current group-data-[state=indeterminate]/cb:block"
        />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
