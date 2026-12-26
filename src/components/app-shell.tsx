import * as React from 'react'
import { ChevronLeft, ChevronRight, Ellipsis, Menu, Search } from 'lucide-react'

import { cn } from '@/lib/utils'
import { useTextos, type TextosUi } from '@/lib/textos'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { IconButton } from '@/components/ui/icon-button'
import { ListItem } from '@/components/ui/list-item'
import { NavigationBar, NavigationBarItem } from '@/components/ui/navigation-bar'
import { NavigationRail, NavigationRailItem } from '@/components/ui/navigation-rail'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { MarcaApp, type Marca } from '@/components/marca-app'

/* ───────────────────────────── Tipos ───────────────────────────── */

/** Un destino de la navegación principal. La app filtra los que el usuario no puede ver. */
type DestinoShell = {
  /** Identidad estable (clave de React). */
  id: string
  etiqueta: string
  /** Ícono de 24 px. */
  icono: React.ReactNode
  /** Ícono relleno para el destino activo. */
  iconoActivo?: React.ReactNode
  /** Lo decide la app (ruta exacta, prefijo, hash). */
  activo?: boolean
  /** Contador o punto (ver `NavBadge`). */
  badge?: number | boolean
  badgeLabel?: string
  /**
   * Elemento enlace de la app, SIN hijos: `<a href="#/tablero" />` o `<Link to="/tablero" />`.
   * El shell le pone el contenido (mecanismo `asChild`): no conoce el router.
   */
  enlace?: React.ReactElement
  /** Sin `enlace`: el destino es un botón (abre algo en lugar de navegar). */
  onSelect?: () => void
}

/** Acción de cuenta (exportar, ajustes, «Cerrar sesión»). La sesión es de la app. */
type AccionCuentaShell = {
  id: string
  etiqueta: string
  icono: React.ReactNode
  /** Enlace de la app sin hijos, igual que en `DestinoShell`. */
  enlace?: React.ReactElement
  onSelect?: () => void
  deshabilitada?: boolean
}

/** Datos que se muestran en el pie de cuenta. Solo se dibujan: el shell no conoce la sesión. */
type CuentaShell = {
  email: string
  /** Versión de la app, ya formateada («v1.4.2»). */
  version?: React.ReactNode
}

/** Búsqueda global: un disparador (la app abre su paleta o su pantalla de búsqueda). */
type BusquedaShell = {
  onAbrir: () => void
  /** Por defecto, el texto `buscar` del contexto de textos. */
  etiqueta?: string
  /** Atajo visible en el drawer («Ctrl+K»). */
  atajo?: string
}

/** Textos propios del shell. Por defecto, los del contexto `textos` (`useTextos()`). */
type TextosShell = Pick<
  TextosUi,
  | 'mas'
  | 'masTitulo'
  | 'masDescripcion'
  | 'expandirMenu'
  | 'contraerMenu'
  | 'menuCuenta'
  | 'sesionActiva'
>

/* ──────────────────────── Clase de ventana ─────────────────────── */

/** Clases de tamaño de ventana de Material 3: < 600 · 600–839 · 840–1199 · ≥ 1200. */
type ClaseVentana = 'compacto' | 'mediano' | 'expandido' | 'grande'

const CORTES = [
  ['(min-width: 1200px)', 'grande'],
  ['(min-width: 840px)', 'expandido'],
  ['(min-width: 600px)', 'mediano'],
] as const

function leerVentana(): ClaseVentana {
  if (typeof globalThis.matchMedia !== 'function') return 'compacto'
  return CORTES.find(([q]) => globalThis.matchMedia(q).matches)?.[1] ?? 'compacto'
}

function suscribirVentana(avisar: () => void) {
  if (typeof globalThis.matchMedia !== 'function') return () => {}
  const consultas = CORTES.map(([q]) => globalThis.matchMedia(q))
  consultas.forEach((m) => m.addEventListener('change', avisar))
  return () => consultas.forEach((m) => m.removeEventListener('change', avisar))
}

/** La clase de ventana actual. Los únicos cortes del sistema: 600, 840 y 1200. */
function useClaseVentana(): ClaseVentana {
  return React.useSyncExternalStore(suscribirVentana, leerVentana, () => 'compacto')
}

/* ─────────────────────────── Colapso ──────────────────────────── */

function leerGuardado(clave: string | undefined): boolean | null {
  if (!clave) return null
  try {
    const valor = globalThis.localStorage?.getItem(clave)
    return valor === null || valor === undefined ? null : valor === '1'
  } catch {
    return null
  }
}

/**
 * Estado del drawer: controlado (`colapsado`) o propio. El propio se recuerda en `localStorage`
 * solo si la app da una `clave`. Sin dato guardado: abierto desde 1200 px, rail antes.
 */
function useColapso(
  ventana: ClaseVentana,
  clave: string | undefined,
  controlado: boolean | undefined,
  avisar: ((colapsado: boolean) => void) | undefined
): [boolean, () => void] {
  const [guardado, setGuardado] = React.useState<boolean | null>(() => leerGuardado(clave))
  const colapsado = controlado ?? guardado ?? ventana !== 'grande'
  const alternar = () => {
    const nuevo = !colapsado
    // El efecto hacia afuera (localStorage, aviso) va fuera del updater de setState.
    if (controlado === undefined) setGuardado(nuevo)
    if (clave) {
      try {
        globalThis.localStorage?.setItem(clave, nuevo ? '1' : '0')
      } catch {
        // Sin almacenamiento (modo privado): el estado vale mientras dure la página.
      }
    }
    avisar?.(nuevo)
  }
  return [colapsado, alternar]
}

/* ─────────────────────────── Piezas ───────────────────────────── */

const inicialDe = (email: string) => (email.trim().charAt(0) || '?').toUpperCase()

/** Pone `contenido` como hijos del enlace de la app (o devuelve null si no hay enlace). */
function conContenido(enlace: React.ReactElement | undefined, contenido: React.ReactNode) {
  if (!enlace || !React.isValidElement(enlace)) return null
  return React.cloneElement(enlace as React.ReactElement<{ children?: React.ReactNode }>, {
    children: contenido,
  })
}

/** Bloque «Sesión activa»: `surface-container-low`, forma `md`, email `title-sm` y versión. */
function BloqueCuenta({
  cuenta,
  etiqueta,
  className,
}: {
  cuenta: CuentaShell
  etiqueta: string
  className?: string
}) {
  return (
    <div
      data-slot="app-shell-cuenta"
      className={cn('flex flex-col rounded-lg bg-surface-container-low px-4 py-3', className)}
    >
      <p className="text-m3-label-sm tracking-wide text-on-surface-variant uppercase">{etiqueta}</p>
      <p className="truncate text-m3-title-sm text-on-surface" title={cuenta.email}>
        {cuenta.email}
      </p>
      {cuenta.version ? (
        <p className="mt-1 text-m3-body-sm text-on-surface-variant">{cuenta.version}</p>
      ) : null}
    </div>
  )
}

/**
 * Menú de cuenta (avatar): email y versión arriba, los destinos (solo en compacto sin barra) y
 * las acciones de cuenta. Sin `cuenta`, el disparador es un ícono de menú.
 */
function MenuCuenta({
  cuenta,
  destinos,
  acciones,
  textos,
  abrirMenu,
  lado,
}: {
  cuenta?: CuentaShell
  destinos: DestinoShell[]
  acciones: AccionCuentaShell[]
  textos: TextosShell
  abrirMenu: string
  lado: 'top' | 'bottom'
}) {
  if (!cuenta && destinos.length === 0 && acciones.length === 0) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {cuenta ? (
          <button
            type="button"
            aria-label={textos.menuCuenta}
            className="state-layer relative shrink-0 rounded-full after:absolute after:-inset-1 after:content-[''] focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-hidden"
          >
            <Avatar>
              <AvatarFallback>{inicialDe(cuenta.email)}</AvatarFallback>
            </Avatar>
          </button>
        ) : (
          <IconButton aria-label={abrirMenu}>
            <Menu aria-hidden="true" />
          </IconButton>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent side={lado} align={lado === 'top' ? 'start' : 'end'} className="w-64">
        {cuenta ? (
          <DropdownMenuLabel className="flex flex-col gap-0.5">
            <span className="truncate text-m3-title-sm text-on-surface">{cuenta.email}</span>
            {cuenta.version ? <span className="text-m3-body-sm">{cuenta.version}</span> : null}
          </DropdownMenuLabel>
        ) : null}
        {cuenta && (destinos.length > 0 || acciones.length > 0) ? <DropdownMenuSeparator /> : null}
        {destinos.map((d) => (
          <ItemDeMenu
            key={d.id}
            etiqueta={d.etiqueta}
            icono={d.icono}
            enlace={d.enlace}
            onSelect={d.onSelect}
            activo={d.activo}
          />
        ))}
        {destinos.length > 0 && acciones.length > 0 ? <DropdownMenuSeparator /> : null}
        {acciones.map((a) => (
          <ItemDeMenu
            key={a.id}
            etiqueta={a.etiqueta}
            icono={a.icono}
            enlace={a.enlace}
            onSelect={a.onSelect}
            deshabilitada={a.deshabilitada}
          />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ItemDeMenu({
  etiqueta,
  icono,
  enlace,
  onSelect,
  activo,
  deshabilitada,
}: {
  etiqueta: string
  icono: React.ReactNode
  enlace?: React.ReactElement
  onSelect?: () => void
  activo?: boolean
  deshabilitada?: boolean
}) {
  const contenido = (
    <>
      <span className="flex shrink-0 text-on-surface-variant [&_svg]:size-5">{icono}</span>
      <span className="min-w-0 flex-1 truncate">{etiqueta}</span>
    </>
  )
  const clases = cn('gap-3', activo && 'bg-secondary-container text-on-secondary-container')
  if (enlace) {
    return (
      <DropdownMenuItem
        asChild
        className={clases}
        disabled={deshabilitada}
        onSelect={onSelect}
        aria-current={activo ? 'page' : undefined}
      >
        {conContenido(enlace, contenido)}
      </DropdownMenuItem>
    )
  }
  return (
    <DropdownMenuItem className={clases} disabled={deshabilitada} onSelect={onSelect}>
      {contenido}
    </DropdownMenuItem>
  )
}

/** Disparador de la búsqueda en el drawer: un botón con aspecto de search bar (pill de 56). */
function BotonBusqueda({ busqueda, etiqueta }: { busqueda: BusquedaShell; etiqueta: string }) {
  return (
    <button
      type="button"
      onClick={busqueda.onAbrir}
      data-slot="app-shell-busqueda"
      className="state-layer flex h-14 w-full items-center gap-3 rounded-full bg-surface-container-high px-4 text-on-surface-variant focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-hidden"
    >
      <Search className="size-6 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-left text-m3-body-lg">{etiqueta}</span>
      {busqueda.atajo ? (
        <span className="text-m3-label-md" aria-hidden="true">
          {busqueda.atajo}
        </span>
      ) : null}
    </button>
  )
}

/* ─────────────────────────── AppShell ─────────────────────────── */

/**
 * En el drawer quedan unos 140 px para el nombre de la app y `MarcaApp` lo corta con puntos
 * suspensivos. Acá va completo: sigue en otra línea, y si tiene una palabra que tampoco entra sola
 * en `title-lg` (más de 12 letras), baja a `title-md`.
 */
const NOMBRE_COMPLETO =
  '[&>span:last-child]:[overflow-wrap:anywhere] [&>span:last-child]:whitespace-normal'
const NOMBRE_CHICO = '[&>span:last-child]:text-m3-title-md'

/** Cuántos destinos entran en la barra inferior sin «Más» (anatomía §1). */
const MAX_BARRA = 5

type AppShellProps = Omit<React.ComponentProps<'div'>, 'children'> & {
  marca: Marca
  /** Destinos principales, ya filtrados por permiso. */
  destinos: DestinoShell[]
  /** Datos del pie de cuenta. Sin esto, no hay bloque de cuenta. */
  cuenta?: CuentaShell
  /** Acciones de cuenta, en orden («Cerrar sesión» al final: la pone la app). */
  accionesCuenta?: AccionCuentaShell[]
  /** Búsqueda global, si la app la tiene. */
  busqueda?: BusquedaShell
  /**
   * Clave de `localStorage` donde se recuerda el colapso del drawer. La define la app (por ejemplo
   * `'<app>:shell:colapsado'`). Sin clave, el estado vive solo mientras dure la página.
   */
  claveColapso?: string
  /** Colapso controlado por la app (con `onColapsadoChange`). */
  colapsado?: boolean
  onColapsadoChange?: (colapsado: boolean) => void
  /** Fuerza una clase de ventana (catálogo, tests). Por defecto, la de `matchMedia`. */
  ventana?: ClaseVentana
  /** Textos propios del shell; los que falten salen del contexto `textos`. */
  textos?: Partial<TextosShell>
  /** Id del `<main>` (destino de un «Saltar al contenido»). */
  idContenido?: string
  /**
   * Pie de todas las pantallas (`<PieMarca variante="banda" … />`). Va después de `<main>`, al fondo de la
   * ventana aunque la pantalla sea corta, y por encima de la barra inferior.
   */
  pie?: React.ReactNode
  /** Botón fijo de toda la app (`<SelectorTema flotante />`). La página le deja su lugar. */
  flotante?: React.ReactNode
  children?: React.ReactNode
}

/**
 * Shell con sesión (anatomía §1). Ninguna pantalla dibuja navegación, logo ni datos de la cuenta
 * por su cuenta: todo eso pasa por acá.
 *
 * - Expandido y grande (≥ 840 px): navigation drawer fijo de 288 px (marca, búsqueda, destinos y
 *   pie de cuenta), colapsable a rail de 80 px.
 * - Mediano (600–839 px): rail de 80 px, sin opción de expandirlo.
 * - Compacto (< 600 px), con 3 o más destinos: navigation bar abajo (80 px). Si no entran (más de
 *   5, o hay cuenta que mostrar), los primeros y «Más», que abre una hoja inferior con el resto,
 *   el bloque de cuenta y las acciones de cuenta. Con el teclado en pantalla (`teclado:`) se oculta.
 * - Compacto con 1 o 2 destinos: barra de marca arriba (logo 32 y nombre) y, a la derecha, el
 *   avatar que abre el menú de cuenta (con los destinos).
 *
 * Cambiar de clase de ventana (girar el teléfono, achicar la ventana) conserva el contenido: `<main>` no
 * se desmonta y no se pierde lo escrito en un formulario ni un diálogo abierto.
 *
 * Lo que NO hace: consultar datos, conocer la sesión o el router, filtrar por permisos. Los
 * enlaces llegan como elementos (`enlace`) y el estado activo por `activo`. Las páginas usan
 * `PageShell` con `barraInferior` cuando el shell muestra la barra inferior, con `pie` o sin él.
 */
function AppShell({
  marca,
  destinos,
  cuenta,
  accionesCuenta = [],
  busqueda,
  claveColapso,
  colapsado: colapsadoControlado,
  onColapsadoChange,
  ventana: ventanaForzada,
  textos: textosProp,
  idContenido,
  pie,
  flotante,
  className,
  children,
  ...props
}: AppShellProps) {
  const textosUi = useTextos()
  const textos: TextosShell = {
    mas: textosUi.mas,
    masTitulo: textosUi.masTitulo,
    masDescripcion: textosUi.masDescripcion,
    expandirMenu: textosUi.expandirMenu,
    contraerMenu: textosUi.contraerMenu,
    menuCuenta: textosUi.menuCuenta,
    sesionActiva: textosUi.sesionActiva,
    ...textosProp,
  }
  const ventanaMedida = useClaseVentana()
  const ventana = ventanaForzada ?? ventanaMedida
  const [colapsado, alternar] = useColapso(
    ventana,
    claveColapso,
    colapsadoControlado,
    onColapsadoChange
  )
  const etiquetaBusqueda = busqueda?.etiqueta ?? textosUi.buscar
  const hayCuenta = cuenta !== undefined || accionesCuenta.length > 0

  const compacto = ventana === 'compacto'
  const conBarra = compacto && destinos.length + (busqueda ? 1 : 0) > 2
  const rail = ventana === 'mediano' || colapsado
  const etiquetaAlternar = rail ? textos.expandirMenu : textos.contraerMenu

  const palabraLarga = marca.nombre.split(/\s+/).some((p) => p.length > 12)

  const cabecera = compacto ? null : (
    <div className="flex w-full flex-col items-stretch gap-4">
      <div
        className={cn(
          'flex min-h-14 items-center',
          rail ? 'flex-col justify-center gap-2' : 'gap-3 pr-1 pl-4'
        )}
      >
        <MarcaApp
          marca={marca}
          orientacion="horizontal"
          tamano={40}
          soloLogo={rail}
          className={rail ? undefined : cn('flex-1', NOMBRE_COMPLETO, palabraLarga && NOMBRE_CHICO)}
        />
        {ventana === 'mediano' ? null : (
          <IconButton
            aria-label={etiquetaAlternar}
            title={etiquetaAlternar}
            aria-expanded={!rail}
            onClick={alternar}
          >
            {rail ? <ChevronRight aria-hidden="true" /> : <ChevronLeft aria-hidden="true" />}
          </IconButton>
        )}
      </div>
      {busqueda ? (
        rail ? (
          <div className="flex justify-center">
            <IconButton
              variant="tonal"
              aria-label={etiquetaBusqueda}
              title={etiquetaBusqueda}
              onClick={busqueda.onAbrir}
            >
              <Search aria-hidden="true" />
            </IconButton>
          </div>
        ) : (
          <BotonBusqueda busqueda={busqueda} etiqueta={etiquetaBusqueda} />
        )
      ) : null}
    </div>
  )

  const pieDeCuenta =
    compacto || !hayCuenta ? undefined : rail ? (
      <div className="flex justify-center py-3">
        <MenuCuenta
          cuenta={cuenta}
          destinos={[]}
          acciones={accionesCuenta}
          textos={textos}
          abrirMenu={textosUi.abrirMenu}
          lado="top"
        />
      </div>
    ) : (
      <div className="flex flex-col gap-1 border-t border-outline-variant pt-3">
        {cuenta ? (
          <BloqueCuenta cuenta={cuenta} etiqueta={textos.sesionActiva} className="mb-2" />
        ) : null}
        {accionesCuenta.map((a) => (
          <NavigationRailItem
            key={a.id}
            asChild={a.enlace !== undefined}
            icon={a.icono}
            label={a.etiqueta}
            onClick={a.onSelect}
            disabled={a.enlace ? undefined : a.deshabilitada}
            aria-disabled={a.enlace && a.deshabilitada ? true : undefined}
            className="disabled:pointer-events-none disabled:opacity-(--md-disabled-content)"
          >
            {a.enlace}
          </NavigationRailItem>
        ))}
      </div>
    )

  // Un solo árbol para las 4 clases de ventana: `<main>` queda siempre en el mismo lugar entre dos
  // huecos. Con un `return` por clase, girar el teléfono lo desmontaba y se perdía lo cargado.
  return (
    <div
      data-slot="app-shell"
      data-ventana={ventana}
      data-barra-inferior={conBarra ? 'true' : undefined}
      data-colapsado={compacto ? undefined : rail ? 'true' : 'false'}
      className={cn('flex min-h-dvh bg-surface text-on-surface', compacto && 'flex-col', className)}
      {...props}
    >
      {conBarra ? null : compacto ? (
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 bg-surface px-4">
          <MarcaApp marca={marca} orientacion="horizontal" tamano={32} />
          <div className="flex shrink-0 items-center gap-1">
            {busqueda ? (
              <IconButton aria-label={etiquetaBusqueda} onClick={busqueda.onAbrir}>
                <Search aria-hidden="true" />
              </IconButton>
            ) : null}
            <MenuCuenta
              cuenta={cuenta}
              destinos={destinos}
              acciones={accionesCuenta}
              textos={textos}
              abrirMenu={textosUi.abrirMenu}
              lado="bottom"
            />
          </div>
        </header>
      ) : (
        <NavigationRail
          aria-label={textosUi.navegacionPrincipal}
          expanded={!rail}
          header={cabecera}
          footer={pieDeCuenta}
          className="sticky top-0 h-dvh self-start overflow-x-hidden overflow-y-auto transition-[width] duration-m3-medium ease-m3-standard"
        >
          {destinos.map((d) => (
            <NavigationRailItem
              key={d.id}
              asChild={d.enlace !== undefined}
              activo={d.activo}
              icon={d.icono}
              activeIcon={d.iconoActivo}
              label={d.etiqueta}
              badge={d.badge}
              badgeLabel={d.badgeLabel}
              title={rail ? d.etiqueta : undefined}
              onClick={d.onSelect}
            >
              {d.enlace}
            </NavigationRailItem>
          ))}
        </NavigationRail>
      )}
      {/* Sin pie, el envoltorio no cuenta: `<main>` se ubica como hijo directo del shell. */}
      <div className={pie ? 'flex min-w-0 flex-1 flex-col' : 'contents'}>
        <main id={idContenido} className="min-w-0 flex-1">
          {children}
        </main>
        {pie}
      </div>
      {conBarra ? (
        <BarraInferior
          destinos={destinos}
          cuenta={cuenta}
          acciones={accionesCuenta}
          busqueda={busqueda}
          etiquetaBusqueda={etiquetaBusqueda}
          textos={textos}
          etiquetaNav={textosUi.navegacionPrincipal}
        />
      ) : null}
      {flotante}
    </div>
  )
}

/** Compacto con 3 o más destinos: navigation bar inferior y, si hace falta, la hoja «Más». */
function BarraInferior({
  destinos,
  cuenta,
  acciones,
  busqueda,
  etiquetaBusqueda,
  textos,
  etiquetaNav,
}: {
  destinos: DestinoShell[]
  cuenta?: CuentaShell
  acciones: AccionCuentaShell[]
  busqueda?: BusquedaShell
  etiquetaBusqueda: string
  textos: TextosShell
  etiquetaNav: string
}) {
  const [abierta, setAbierta] = React.useState(false)
  const lugaresBusqueda = busqueda ? 1 : 0
  const hayCuenta = cuenta !== undefined || acciones.length > 0
  const conMas = destinos.length + lugaresBusqueda > MAX_BARRA || hayCuenta
  const lugares = (conMas ? MAX_BARRA - 1 : MAX_BARRA) - lugaresBusqueda
  const visibles = destinos.slice(0, lugares)
  const resto = destinos.slice(lugares)
  const masActivo = resto.some((d) => d.activo)
  const cerrar = () => setAbierta(false)

  return (
    <NavigationBar
      aria-label={etiquetaNav}
      className="fixed inset-x-0 bottom-0 z-30 teclado:hidden"
    >
      {visibles.map((d) => (
        <NavigationBarItem
          key={d.id}
          asChild={d.enlace !== undefined}
          activo={d.activo}
          icon={d.icono}
          activeIcon={d.iconoActivo}
          label={d.etiqueta}
          badge={d.badge}
          badgeLabel={d.badgeLabel}
          onClick={d.onSelect}
        >
          {d.enlace}
        </NavigationBarItem>
      ))}
      {busqueda ? (
        <NavigationBarItem
          icon={<Search aria-hidden="true" />}
          label={etiquetaBusqueda}
          onClick={busqueda.onAbrir}
        />
      ) : null}
      {conMas ? (
        <Sheet open={abierta} onOpenChange={setAbierta}>
          <SheetTrigger asChild>
            <NavigationBarItem
              icon={<Ellipsis aria-hidden="true" />}
              label={textos.mas}
              activo={masActivo}
            />
          </SheetTrigger>
          <SheetContent
            side="bottom"
            className="p-0 pt-6 pb-[calc(env(safe-area-inset-bottom)+1rem)]"
            onOpenAutoFocus={(event) => {
              // El FocusScope de Radix salta los enlaces al elegir el primer elemento: con
              // destinos `<a>` el foco caía en la primera acción de cuenta («Cerrar sesión») y un
              // Enter apenas abierta la ejecutaba. El foco va al primer destino de la hoja o, sin
              // destinos, al contenido (que anuncia el título).
              event.preventDefault()
              const contenido = event.currentTarget as HTMLElement
              const primero = contenido.querySelector<HTMLElement>('[data-destino-mas]')
              ;(primero ?? contenido).focus()
            }}
          >
            <SheetHeader className="px-4 pt-2 pr-14 pb-2 text-left">
              <SheetTitle>{textos.masTitulo}</SheetTitle>
              <SheetDescription>{textos.masDescripcion}</SheetDescription>
            </SheetHeader>
            <div className="flex flex-col">
              {resto.length > 0 ? (
                // Sigue siendo la navegación principal: la de la barra queda oculta para el
                // lector de pantalla mientras la hoja está abierta.
                <nav aria-label={etiquetaNav}>
                  <ul>
                    {resto.map((d) => (
                      <li key={d.id}>
                        <ListItem
                          asChild={d.enlace !== undefined}
                          selected={d.activo}
                          data-destino-mas=""
                          aria-current={d.enlace && d.activo ? 'page' : undefined}
                          leading={d.icono}
                          headline={d.etiqueta}
                          onClick={() => {
                            cerrar()
                            if (!d.enlace) d.onSelect?.()
                          }}
                          className="[&_svg]:size-6"
                        >
                          {d.enlace}
                        </ListItem>
                      </li>
                    ))}
                  </ul>
                </nav>
              ) : null}
              {cuenta ? (
                <BloqueCuenta
                  cuenta={cuenta}
                  etiqueta={textos.sesionActiva}
                  className="mx-4 my-2 bg-surface-container-high"
                />
              ) : null}
              {acciones.map((a) =>
                a.enlace ? (
                  <ListItem
                    key={a.id}
                    asChild
                    leading={a.icono}
                    headline={a.etiqueta}
                    onClick={cerrar}
                    aria-disabled={a.deshabilitada ? true : undefined}
                    className="[&_svg]:size-6 aria-disabled:pointer-events-none aria-disabled:opacity-(--md-disabled-content)"
                  >
                    {a.enlace}
                  </ListItem>
                ) : (
                  <ListItem
                    key={a.id}
                    asChild
                    leading={a.icono}
                    headline={a.etiqueta}
                    className="[&_svg]:size-6 disabled:pointer-events-none disabled:opacity-(--md-disabled-content)"
                  >
                    <button
                      type="button"
                      disabled={a.deshabilitada}
                      onClick={() => {
                        cerrar()
                        a.onSelect?.()
                      }}
                    />
                  </ListItem>
                )
              )}
            </div>
          </SheetContent>
        </Sheet>
      ) : null}
    </NavigationBar>
  )
}

export {
  AppShell,
  useClaseVentana,
  type AppShellProps,
  type DestinoShell,
  type AccionCuentaShell,
  type CuentaShell,
  type BusquedaShell,
  type TextosShell,
  type ClaseVentana,
}
