import * as React from 'react'

import { cn } from '@/lib/utils'
import {
  ItemDeLista,
  ListaDestinos,
  NavBadge,
  NavLink,
  contenidoDelDestino,
  type NavDestinoProps,
} from '@/components/ui/nav-link'

const RailContext = React.createContext(false)

/**
 * Ítem de `NavigationRail`.
 * - Compacto (rail de 80 px): ícono en un indicador pill de 56 × 32 y etiqueta `label-md` debajo.
 * - Expandido (drawer): fila pill de 56 px con ícono, etiqueta `label-lg` y badge a la derecha.
 *
 * Enlaces por `asChild` y estado activo por `activo`, igual que `NavigationBarItem`.
 */
function NavigationRailItem({
  icon,
  activeIcon,
  label,
  badge,
  badgeLabel,
  activo = false,
  asChild = false,
  className,
  children,
  ...props
}: NavDestinoProps) {
  const expandido = React.useContext(RailContext)
  const iconoActual = activo && activeIcon ? activeIcon : icon

  if (expandido) {
    const contenido = (
      <>
        {iconoActual}
        <span className="min-w-0 flex-1 truncate text-left">{label}</span>
        <NavBadge badge={badge} label={badgeLabel} />
      </>
    )
    return (
      <ItemDeLista className="w-full shrink-0">
        <NavLink
          asChild={asChild}
          activo={activo}
          data-slot="navigation-rail-item"
          className={cn(
            'state-layer flex h-14 w-full shrink-0 items-center gap-3 rounded-full px-4 text-m3-label-lg [&_svg]:size-6 [&_svg]:shrink-0',
            activo
              ? 'bg-secondary-container text-on-secondary-container'
              : 'text-on-surface-variant',
            className
          )}
          {...props}
        >
          {contenidoDelDestino(asChild, children, contenido)}
        </NavLink>
      </ItemDeLista>
    )
  }

  const contenido = (
    <>
      <span
        data-slot="nav-indicador"
        className={cn(
          'state-layer relative flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-m3-short ease-m3-standard [&_svg]:size-6',
          activo && 'bg-secondary-container text-on-secondary-container'
        )}
      >
        {iconoActual}
        <NavBadge badge={badge} label={badgeLabel} className="absolute top-0.5 right-2.5" />
      </span>
      <span className={cn('max-w-full truncate', activo && 'font-semibold')}>{label}</span>
    </>
  )
  return (
    <ItemDeLista className="w-full shrink-0">
      <NavLink
        asChild={asChild}
        activo={activo}
        data-slot="navigation-rail-item"
        className={cn(
          'flex min-h-14 w-full shrink-0 flex-col items-center gap-1 rounded-lg text-center text-m3-label-md',
          activo ? 'text-on-surface' : 'text-on-surface-variant',
          className
        )}
        {...props}
      >
        {contenidoDelDestino(asChild, children, contenido)}
      </NavLink>
    </ItemDeLista>
  )
}

type NavigationRailProps = React.ComponentProps<'nav'> & {
  /** Nombre accesible del landmark `nav`. */
  'aria-label': string
  /** Variante expandida (navigation drawer de 288 px): ítems pill con la etiqueta al costado. */
  expanded?: boolean
  /** Slot superior (marca, botón de menú, búsqueda). */
  header?: React.ReactNode
  /** FAB opcional arriba de los destinos. */
  fab?: React.ReactNode
  /** Slot inferior (cuenta, ajustes). */
  footer?: React.ReactNode
}

/**
 * Navigation rail Material 3: 80 px de ancho sobre `surface`, con FAB opcional arriba y los
 * destinos (`NavigationRailItem`). Con `expanded` pasa a navigation drawer (288 px, ítems pill
 * de 56 px). Los destinos son una lista dentro del `nav`; `header`, `fab` y `footer` quedan fuera de
 * ella. El alto lo pone el contenedor (`h-full` por defecto).
 *
 * En el rail compacto, `header`, `fab` y `footer` quedan centrados en los 80 px, igual que los
 * destinos: un botón de ícono suelto en esos slots no necesita `mx-auto`.
 */
function NavigationRail({
  className,
  expanded = false,
  header,
  fab,
  footer,
  children,
  ...props
}: NavigationRailProps) {
  return (
    <RailContext.Provider value={expanded}>
      <nav
        data-slot="navigation-rail"
        data-expanded={expanded ? 'true' : 'false'}
        className={cn(
          'flex h-full shrink-0 flex-col bg-surface py-3',
          expanded
            ? 'w-72 items-stretch px-3 [@media(max-height:599px)]:overflow-y-auto'
            : 'w-20 items-center px-0',
          className
        )}
        {...props}
      >
        {header ? (
          <div className={cn('mb-4 flex w-full items-center', !expanded && 'justify-center')}>
            {header}
          </div>
        ) : null}
        {fab ? <div className="mb-4 flex">{fab}</div> : null}
        <div
          className={cn(
            'flex-1 overflow-y-auto px-1 py-1',
            // Con poca altura, la cabecera y el pie dejaban la lista en unos píxeles: ahí conserva su
            // alto y se desplaza el `nav` entero.
            expanded ? '[@media(max-height:599px)]:flex-[1_0_auto]' : 'w-full'
          )}
        >
          <ListaDestinos className={cn('flex flex-col', expanded ? 'gap-1' : 'items-center gap-3')}>
            {children}
          </ListaDestinos>
        </div>
        {footer ? (
          <div className={cn('mt-4 flex w-full flex-col gap-2', !expanded && 'items-center')}>
            {footer}
          </div>
        ) : null}
      </nav>
    </RailContext.Provider>
  )
}

export { NavigationRail, NavigationRailItem, type NavigationRailProps }
