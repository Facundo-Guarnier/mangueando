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

/**
 * Ítem de `NavigationBar`: ícono 24 dentro de un indicador pill de 64 × 32 (`secondary-container`
 * cuando está activo) y etiqueta `label-md` debajo. Área táctil de 48 px o más.
 *
 *   <NavigationBarItem asChild activo icon={<Inicio />} label="Inicio"><a href="#/inicio" /></NavigationBarItem>
 *   <NavigationBarItem icon={<Mas />} label="Más" aria-haspopup="dialog" onClick={abrir} />
 */
function NavigationBarItem({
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
  const contenido = (
    <>
      <span
        data-slot="nav-indicador"
        className={cn(
          'state-layer relative flex h-8 w-16 max-w-full items-center justify-center rounded-full transition-colors duration-m3-short ease-m3-standard [&_svg]:size-6',
          // En la barra cede: no le suma ancho mínimo al destino.
          'in-data-[slot=nav-destinos]:w-full in-data-[slot=nav-destinos]:max-w-16',
          activo && 'bg-secondary-container text-on-secondary-container'
        )}
      >
        {activo && activeIcon ? activeIcon : icon}
        <NavBadge
          badge={badge}
          label={badgeLabel}
          className="absolute top-0.5 right-[calc(50%-1.125rem)]"
        />
      </span>
      <span
        // El destino activo va en seminegrita, más ancha: una copia invisible reserva siempre ese ancho, para
        // que la barra no pase de una fila a dos al cambiar de destino.
        data-etiqueta={typeof label === 'string' ? label : undefined}
        className={cn(
          'max-w-full text-center wrap-anywhere',
          typeof label === 'string' &&
            'flex flex-col items-center after:invisible after:h-0 after:max-w-full after:overflow-hidden after:font-semibold after:content-[attr(data-etiqueta)]',
          activo && 'font-semibold'
        )}
      >
        {label}
      </span>
    </>
  )
  return (
    // El `w-16` no manda en la fila (`flex-1` parte de 0): es lo que aporta cada destino en una barra con ancho
    // según su contenido, para que el indicador conserve sus 64 px.
    <ItemDeLista className="flex w-16 min-w-fit flex-1">
      <NavLink
        asChild={asChild}
        activo={activo}
        data-slot="navigation-bar-item"
        className={cn(
          'group flex min-h-12 min-w-12 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-m3-label-md',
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

type NavigationBarProps = React.ComponentProps<'nav'> & {
  /** Nombre accesible del landmark `nav`. */
  'aria-label': string
}

/** Barras montadas. El alto lo publica una sola: la que está marcada como barra inferior de la página. */
const barras = new Set<HTMLElement>()
let marcas: MutationObserver | undefined

/** Marcada, o dentro de un armazón marcado; no cuenta una que está en el contenido (`<main>`) de ese armazón. */
function esBarraInferior(barra: HTMLElement): boolean {
  const marca = barra.closest('[data-barra-inferior="true"]')
  const main = barra.closest('main')
  return marca !== null && !(main && main !== marca && marca.contains(main))
}

/** Con `offsetHeight`, que no cuenta la escala de una animación de entrada. */
function publicarAlto() {
  const raiz = document.documentElement
  const altos = [...barras].filter(esBarraInferior).map((b) => b.offsetHeight)
  const alto = Math.max(0, ...altos)
  if (alto > 0) raiz.style.setProperty('--barra-inferior-alto', `${alto}px`)
  else raiz.style.removeProperty('--barra-inferior-alto')
}

/**
 * Publica en `<html>` el alto medido de la barra (`--barra-inferior-alto`), para lo que se apoya encima:
 * `page-shell`, `sonner`, el botón flotante y la banda de `pie-marca`. Pisa el valor de una fila que da
 * el estilo base: con letra muy grande la barra tiene más. Solo si está marcada como barra inferior de la
 * página (`data-barra-inferior="true"`, lo pone `app-shell`); la marca puede llegar o irse después. Oculta no
 * publica nada.
 */
function useAltoDeLaBarra(ref: React.RefObject<HTMLElement | null>) {
  React.useLayoutEffect(() => {
    const barra = ref.current
    if (!barra || typeof ResizeObserver === 'undefined') return
    barras.add(barra)
    if (!marcas) {
      marcas = new MutationObserver(publicarAlto)
      marcas.observe(document.documentElement, {
        subtree: true,
        attributeFilter: ['data-barra-inferior'],
      })
    }
    publicarAlto()
    const tamanio = new ResizeObserver(publicarAlto)
    tamanio.observe(barra, { box: 'border-box' })
    return () => {
      tamanio.disconnect()
      barras.delete(barra)
      publicarAlto()
      if (barras.size > 0) return
      marcas?.disconnect()
      marcas = undefined
    }
  }, [ref])
}

/**
 * Navigation bar Material 3 (inferior): 80 px de alto, `surface-container`, de 3 a 5 destinos.
 * Los destinos se reparten el ancho por igual; el que tiene una etiqueta larga toma lo que necesita y, si
 * no entran todos (letra muy grande), la barra pasa a dos filas: ningún nombre se corta.
 * Los destinos son una lista dentro del `nav`. No es `fixed`: la ubica el contenedor (por ejemplo
 * `fixed inset-x-0 bottom-0`), que lleva `data-barra-inferior="true"` para que los avisos y las páginas le
 * dejen lugar. Una barra flotante centrada va con `inset-x-0 mx-auto w-fit`: con `left-1/2` dispone de media
 * pantalla y se parte en filas. Reserva la zona segura inferior (`env(safe-area-inset-bottom)`).
 */
function NavigationBar({ className, children, ref, ...props }: NavigationBarProps) {
  const barra = React.useRef<HTMLElement>(null)
  // Sin dependencias propias, React lo reengancha solo si cambia el `ref`, como en un elemento nativo.
  React.useImperativeHandle(ref, () => barra.current as HTMLElement, [])
  useAltoDeLaBarra(barra)
  return (
    <nav
      ref={barra}
      data-slot="navigation-bar"
      className={cn(
        'flex min-h-20 w-full items-stretch bg-surface-container px-2 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]',
        className
      )}
      {...props}
    >
      <ListaDestinos className="flex min-w-0 flex-1 flex-wrap items-stretch gap-1">
        {children}
      </ListaDestinos>
    </nav>
  )
}

export { NavigationBar, NavigationBarItem, type NavigationBarProps }
