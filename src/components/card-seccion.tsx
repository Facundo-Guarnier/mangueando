import * as React from 'react'

import { cn } from '@/lib/utils'
import { cardVariants } from '@/components/ui/card'

type CardSeccionProps = Omit<React.ComponentProps<'section'>, 'title'> & {
  /** Título de la sección (`h2`, `title-sm` en `primary`). */
  titulo: React.ReactNode
  /** Id del `<h2>`. La sección se nombra con él (`aria-labelledby`). Por defecto, uno generado. */
  tituloId?: string
  /** Para llevar el foco al título (queda con `tabIndex=-1`) cuando desaparece lo que tenía el foco. */
  tituloRef?: React.Ref<HTMLHeadingElement>
  /** Ícono de 20 px en `primary`, a la izquierda del título. */
  icono?: React.ReactNode
  /** A la derecha del título: un `Badge` de estado o un dato breve. */
  extra?: React.ReactNode
  /** Una o dos líneas: qué hace la sección (`body-md on-surface-variant`). */
  descripcion?: React.ReactNode
  /** Banner de la sección (un `Alert`): error al guardar, aviso. Va arriba de las acciones. */
  mensaje?: React.ReactNode
  /**
   * Pie de acciones, alineado a la derecha. La principal es `tonal` (el `filled` queda para la
   * acción principal de toda la pantalla); la secundaria, `text`; una destructiva, `text` en
   * `error` y con confirmación.
   */
  acciones?: React.ReactNode
}

/**
 * Card de sección (anatomía §3): la pieza que más se repite en ajustes y cuenta.
 *
 * Card `tonal` (`surface-container-high`), forma `md`, padding 16. Encabezado con ícono 20 y título
 * `title-sm` en `primary` (la única excepción a «nada de `primary` en texto»), `extra` a la
 * derecha, descripción, contenido, mensaje y acciones. Los elementos internos (ítems de una lista)
 * van en `surface-container-highest` o `surface-container`, forma `sm`, sin borde.
 */
function CardSeccion({
  titulo,
  tituloId,
  tituloRef,
  icono,
  extra,
  descripcion,
  mensaje,
  acciones,
  className,
  children,
  ...props
}: CardSeccionProps) {
  const idGenerado = React.useId()
  const idTitulo = tituloId ?? idGenerado
  return (
    <section
      data-slot="card-seccion"
      aria-labelledby={idTitulo}
      className={cn(cardVariants({ variant: 'tonal' }), 'flex flex-col p-4', className)}
      {...props}
    >
      <header className="flex items-center gap-2 text-primary [&>svg]:size-5 [&>svg]:shrink-0">
        {icono}
        <h2
          id={idTitulo}
          ref={tituloRef}
          tabIndex={tituloRef ? -1 : undefined}
          className="min-w-0 text-m3-title-sm text-primary focus-visible:outline-hidden"
        >
          {titulo}
        </h2>
        {extra ? <span className="ml-auto flex shrink-0 items-center">{extra}</span> : null}
      </header>
      {descripcion ? (
        <div className="mt-1 max-w-210 text-m3-body-md text-on-surface-variant">{descripcion}</div>
      ) : null}
      {children ? (
        <div data-slot="card-seccion-contenido" className="mt-4 grid grid-cols-1 gap-4">
          {children}
        </div>
      ) : null}
      {mensaje ? <div className="mt-4 grid gap-2">{mensaje}</div> : null}
      {acciones ? (
        <footer
          data-slot="card-seccion-acciones"
          className="mt-4 flex flex-wrap items-center justify-end gap-2"
        >
          {acciones}
        </footer>
      ) : null}
    </section>
  )
}

export { CardSeccion, type CardSeccionProps }
