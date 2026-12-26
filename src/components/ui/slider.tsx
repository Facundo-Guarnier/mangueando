import * as React from 'react'
import * as SliderPrimitive from '@radix-ui/react-slider'

import { useTextos } from '@/lib/textos'
import { cn } from '@/lib/utils'

/**
 * Slider Material 3: track activo `primary`, inactivo `secondary-container`, thumb `primary` de
 * 20 px. La capa de estado del thumb es un halo (`ring` de `primary` con opacidad): un `::before`
 * del mismo color del thumb sería invisible. Con dos valores es un rango (un thumb por valor).
 *
 * Nombre accesible: el rol `slider` lo tiene cada thumb, no la raíz, así que el `aria-label` (o
 * `aria-labelledby`) que recibe el slider se pasa a los thumbs. Con varios valores, cada thumb suma
 * su parte («Precio (mínimo)», «Precio (máximo)») desde `valorDeRango` de los textos; sin esto Radix
 * pone «Minimum»/«Maximum» en inglés. `etiquetasValores` fija el nombre de cada thumb a mano.
 */
function Slider({
  className,
  defaultValue,
  value,
  etiquetasValores,
  ...props
}: React.ComponentProps<typeof SliderPrimitive.Root> & {
  /** Nombre accesible de cada thumb, en orden. Le gana al derivado del `aria-label`. */
  etiquetasValores?: string[]
}) {
  const textos = useTextos()
  const cantidad = Array.isArray(value)
    ? value.length
    : Array.isArray(defaultValue)
      ? defaultValue.length
      : 1
  const base = props['aria-label']
  const nombreThumb = (i: number) => {
    if (etiquetasValores?.[i]) return { 'aria-label': etiquetasValores[i] }
    if (cantidad === 1) return base ? { 'aria-label': base } : {}
    const parte = textos.valorDeRango(i, cantidad)
    return { 'aria-label': base ? `${base} (${parte})` : parte }
  }
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      defaultValue={defaultValue}
      value={value}
      className={cn(
        'relative flex w-full touch-none select-none items-center data-disabled:opacity-(--md-disabled-content)',
        className
      )}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-4 w-full grow overflow-hidden rounded-full bg-secondary-container">
        <SliderPrimitive.Range className="absolute h-full bg-primary" />
      </SliderPrimitive.Track>
      {Array.from({ length: cantidad }, (_, i) => (
        <SliderPrimitive.Thumb
          key={i}
          {...nombreThumb(i)}
          aria-labelledby={cantidad === 1 ? props['aria-labelledby'] : undefined}
          className="block size-5 rounded-full bg-primary shadow-m3-1 transition-shadow duration-m3-short ease-m3-standard hover:ring-8 hover:ring-primary/16 focus-visible:outline-hidden focus-visible:ring-8 focus-visible:ring-primary/24 active:ring-8 active:ring-primary/24 disabled:pointer-events-none"
        />
      ))}
    </SliderPrimitive.Root>
  )
}

export { Slider }
