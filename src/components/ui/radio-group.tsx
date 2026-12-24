import * as React from 'react'
import * as RadioGroupPrimitive from '@radix-ui/react-radio-group'

import { cn } from '@/lib/utils'

/**
 * Envío implícito de HTML: lo hace el primer botón de envío del formulario. Si está deshabilitado o
 * no hay ninguno, Enter no envía. (Es la misma función de `checkbox`.)
 */
function enviarImplicito(formulario: HTMLFormElement) {
  const boton = [...formulario.elements].find(
    (el): el is HTMLButtonElement | HTMLInputElement =>
      (el instanceof HTMLButtonElement || el instanceof HTMLInputElement) && el.type === 'submit'
  )
  if (boton && !boton.matches(':disabled')) formulario.requestSubmit(boton)
}

/** La prop `form` del grupo: Radix se la pasa a los inputs ocultos, no a los botones. */
const FormContext = React.createContext<string | undefined>(undefined)

/**
 * Radio button Material 3: círculo de 20 px con borde de 2 px `on-surface-variant`; marcado =
 * borde `primary` + punto de 10 px. Área táctil de 40 px.
 *
 * Enter envía el formulario, como en un radio nativo, sin cambiar la opción (Radix lo cancela y no
 * hace nada). Un `onKeyDown` del ítem que cancele el Enter evita el envío.
 */
function RadioGroup({
  className,
  form,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <FormContext.Provider value={form}>
      <RadioGroupPrimitive.Root
        data-slot="radio-group"
        className={cn('grid gap-2', className)}
        form={form}
        {...props}
      />
    </FormContext.Provider>
  )
}

function RadioGroupItem({
  className,
  onKeyDown,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  const form = React.useContext(FormContext)
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        'peer relative aspect-square size-5 shrink-0 rounded-full border-2 border-on-surface-variant text-primary transition-colors duration-m3-short ease-m3-standard after:absolute after:left-1/2 after:top-1/2 after:size-10 after:-translate-x-1/2 after:-translate-y-1/2 after:rounded-full after:content-[""] hover:border-on-surface focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ring-offset-surface disabled:cursor-not-allowed disabled:opacity-(--md-disabled-content) data-[state=checked]:border-primary',
        className
      )}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        if (event.key !== 'Enter' || event.defaultPrevented) return
        const dueno = form ? document.getElementById(form) : event.currentTarget.form
        if (dueno instanceof HTMLFormElement) enviarImplicito(dueno)
      }}
      {...props}
    >
      <RadioGroupPrimitive.Indicator className="flex items-center justify-center">
        <span className="block size-2.5 rounded-full bg-primary" />
      </RadioGroupPrimitive.Indicator>
    </RadioGroupPrimitive.Item>
  )
}

export { RadioGroup, RadioGroupItem }
