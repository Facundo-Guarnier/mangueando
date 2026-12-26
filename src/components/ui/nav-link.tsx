import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'

import { useTextos } from '@/lib/textos'
import { cn } from '@/lib/utils'

/**
 * Destino de navegación genérico: la base de `NavigationBarItem` y `NavigationRailItem`.
 *
 * No conoce el router ni `href`. El enlace lo pone la app con `asChild`:
 *
 *   <NavLink asChild activo={ruta === '/inicio'}><a href="#/inicio">Inicio</a></NavLink>
 *   <NavLink asChild activo={coincide}><Link to="/inicio">Inicio</Link></NavLink>
 *
 * Sin `asChild` es un `<button type="button">` (un destino que abre una hoja o un menú).
 * El estado activo llega por la prop `activo`: el componente pone `aria-current="page"` y
 * `data-activo`, y la app decide cuándo un destino está activo (ruta exacta, prefijo, hash…).
 */
type NavLinkProps = React.ComponentProps<'button'> & {
  /** El hijo único (un `<a>` o el `Link` de la app) pasa a ser el destino. */
  asChild?: boolean
  /** Destino de la pantalla actual: `aria-current="page"` y `data-activo="true"`. */
  activo?: boolean
}

function NavLink({ asChild = false, activo = false, type, className, ...props }: NavLinkProps) {
  const Comp = asChild ? Slot : 'button'
  return (
    <Comp
      data-slot="nav-link"
      data-activo={activo ? 'true' : 'false'}
      aria-current={activo ? 'page' : undefined}
      type={asChild ? undefined : (type ?? 'button')}
      className={cn(
        'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary',
        className
      )}
      {...props}
    />
  )
}

/**
 * Con `asChild`, el contenido armado por el ítem (ícono, indicador, etiqueta) reemplaza los hijos
 * del elemento de la app: `<a href="#/x" />` se renderiza como `<a href="#/x">contenido</a>`.
 * Sin `asChild`, el contenido va directo dentro del botón.
 */
function contenidoDelDestino(
  asChild: boolean,
  children: React.ReactNode,
  contenido: React.ReactNode
): React.ReactNode {
  if (!asChild) return contenido
  if (!React.isValidElement(children)) return null
  return React.cloneElement(children as React.ReactElement<{ children?: React.ReactNode }>, {
    children: contenido,
  })
}

const EnLista = React.createContext(false)

/**
 * Lista de destinos de `NavigationBar` y `NavigationRail`: un `<ul>` para que el lector de pantalla
 * diga cuántos hay. Cada ítem se envuelve solo en su `<li>` (`ItemDeLista`), así que los hijos pueden
 * ser componentes de la app o venir en un fragmento. Lo que no es un destino (un `Separator`, un título
 * de sección) lo envuelve la app en un `<li className="w-full">`. Va dentro del `<nav>`, que pone el nombre. Sin hijos no
 * dibuja nada.
 */
function ListaDestinos({ children, ...props }: React.ComponentProps<'ul'>) {
  if (React.Children.toArray(children).length === 0) return null
  return (
    <EnLista.Provider value={true}>
      <ul data-slot="nav-destinos" {...props}>
        {children}
      </ul>
    </EnLista.Provider>
  )
}

/** Envuelve el destino en un `<li>` si está dentro de `ListaDestinos`; suelto, lo deja como está. */
function ItemDeLista({ children, ...props }: React.ComponentProps<'li'>) {
  return React.useContext(EnLista) ? <li {...props}>{children}</li> : children
}

/** Texto visible del badge, o `null` si no se muestra: `true` = punto, número > 0 = contador. */
function textoBadge(badge: number | boolean | undefined): string | null {
  if (badge === true) return ''
  if (typeof badge === 'number' && badge > 0) return badge > 99 ? '99+' : String(badge)
  return null
}

type NavBadgeProps = {
  /** Número = contador (0 lo oculta, más de 99 muestra «99+»); `true` = punto. */
  badge?: number | boolean
  /**
   * Texto para lectores de pantalla. Punto: el texto completo (por defecto, `pendiente` del contexto de textos).
   * Contador: lo que sigue al número (por defecto, `pendientes` del contexto: «, 3 pendientes»).
   */
  label?: string
  className?: string
}

/** Badge M3 de un destino: punto de 6 px o contador `label-sm`, en `error`. */
function NavBadge({ badge, label, className }: NavBadgeProps) {
  const textos = useTextos()
  const texto = textoBadge(badge)
  if (texto === null) return null
  return (
    <span
      data-slot="nav-badge"
      className={cn(
        'pointer-events-none flex items-center justify-center rounded-full bg-error text-on-error',
        texto === '' ? 'size-1.5' : 'h-4 min-w-4 px-1 text-m3-label-sm',
        className
      )}
    >
      {texto === '' ? (
        <span className="sr-only">{label ?? textos.pendiente}</span>
      ) : (
        <>
          <span aria-hidden="true">{texto}</span>
          <span className="sr-only">{`, ${texto} ${label ?? textos.pendientes}`}</span>
        </>
      )}
    </span>
  )
}

/** Props comunes de un destino de la barra o del rail. */
type NavDestinoProps = Omit<NavLinkProps, 'children'> & {
  /** Ícono de 24 px. */
  icon: React.ReactNode
  /** Ícono alternativo (relleno) cuando el destino está activo. */
  activeIcon?: React.ReactNode
  /** Etiqueta visible. */
  label: React.ReactNode
  badge?: number | boolean
  /** Texto accesible del badge (ver `NavBadge`). */
  badgeLabel?: string
  /** Con `asChild`: el elemento enlace de la app, sin hijos (el ítem le pone el contenido). */
  children?: React.ReactNode
}

export {
  NavLink,
  NavBadge,
  ListaDestinos,
  ItemDeLista,
  contenidoDelDestino,
  textoBadge,
  type NavLinkProps,
  type NavBadgeProps,
  type NavDestinoProps,
}
