import * as React from 'react'
import { Inbox, type LucideIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

type EstadoVacioProps = Omit<React.ComponentProps<'div'>, 'children'> & {
  /** Ícono del círculo. Por defecto, una bandeja. */
  icono?: LucideIcon
  /** Qué falta, en una línea («Todavía no hay elementos»). */
  titulo: React.ReactNode
  /**
   * Qué hacer para que deje de estar vacío. Casi siempre tiene que estar: un vacío que solo dice
   * «Sin elementos» deja al usuario sin saber si no hay nada o si algo falló. Es opcional para los
   * vacíos que el usuario no puede llenar.
   */
  ayuda?: React.ReactNode
  /** La acción que lo llena (por ejemplo, un `Button` «Crear»). */
  accion?: React.ReactNode
}

/**
 * «La consulta funcionó y no hay nada»: uno de los cuatro estados de toda consulta (cargando,
 * error, vacío y datos).
 *
 * Es un componente y no un bloque escrito en cada pantalla para que todos los vacíos se vean
 * iguales: ícono en un círculo `primary-container`, título, ayuda y acción.
 *
 * Va **después** del error: una consulta fallida también deja la lista en `[]`, y si se pregunta
 * primero por el vacío, el error no se ve nunca.
 */
function EstadoVacio({
  icono: Icono = Inbox,
  titulo,
  ayuda,
  accion,
  className,
  ...props
}: EstadoVacioProps) {
  return (
    <div
      data-slot="estado-vacio"
      className={cn(
        'flex flex-col items-center justify-center px-4 py-20 text-center text-on-surface-variant',
        className
      )}
      {...props}
    >
      <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
        <Icono className="size-8" aria-hidden="true" />
      </div>
      <p className="text-m3-title-md text-on-surface">{titulo}</p>
      {ayuda ? (
        <p className="mt-1 max-w-sm text-m3-body-md text-on-surface-variant">{ayuda}</p>
      ) : null}
      {accion ? <div className="mt-6">{accion}</div> : null}
    </div>
  )
}

export { EstadoVacio, type EstadoVacioProps }
