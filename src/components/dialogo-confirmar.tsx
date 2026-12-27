import * as React from 'react'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useTextos } from '@/lib/textos'
import { cn } from '@/lib/utils'

type OpcionesConfirmar = {
  /** Pregunta, en una línea («¿Eliminar el elemento?»). */
  titulo: React.ReactNode
  /** Qué pasa si se confirma. Sin descripción, el diálogo se anuncia solo con el título. */
  descripcion?: React.ReactNode
  /** Texto del botón que confirma. Por defecto, `eliminar` si es destructivo y `confirmar` si no. */
  accion?: React.ReactNode
  /** Texto del botón que cancela. Por defecto, `cancelar` de los textos. */
  cancelar?: React.ReactNode
  /** Acción destructiva: el botón que confirma va en el rol `error`. Por defecto, no. */
  destructivo?: boolean
}

type DialogoConfirmarProps = OpcionesConfirmar & {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirmar: () => void
  /** Clases del contenedor del diálogo. */
  className?: string
}

/** Orígenes de cada confirmación montada: si una abre a otra y se va, la segunda hereda los de la primera. */
const origenesDe = new WeakMap<Element, HTMLElement[]>()

/**
 * A quién devolverle el foco, en orden: el elemento que lo tiene y, si está en un menú, un select, un popover
 * o una hoja, también ese panel (por si sigue abierto y el elemento ya no está) y el botón que lo abrió (por si
 * se cerró antes que la confirmación), subiendo de uno en uno. Al cerrar se usa el primero que siga disponible (`sigueDisponible`). Radix enlaza los dos
 * por `aria-controls` (solo con el panel abierto) y, en los menús, por `aria-labelledby` (también mientras
 * se cierra, pero la app lo puede cambiar). Un botón de adentro del panel que lo cierra también lleva su
 * `aria-controls`: ese no lo abrió y se descarta.
 */
function leerOrigenes(): HTMLElement[] {
  const origenes: HTMLElement[] = []
  if (typeof document === 'undefined') return origenes
  const vistos = new Set<Element>()
  let actual = document.activeElement
  while (actual instanceof HTMLElement && !vistos.has(actual)) {
    vistos.add(actual)
    const confirmacion = actual.closest('[data-confirmar]')
    if (confirmacion) return [...origenes, actual, ...(origenesDe.get(confirmacion) ?? [])]
    const panel: Element | null = actual.closest('[role="menu"], [role="listbox"], [role="dialog"]')
    const esMenu = panel?.getAttribute('role') === 'menu'
    const boton: Element | null = panel
      ? ([...document.querySelectorAll(`[aria-controls="${CSS.escape(panel.id)}"]`)].find(
          (e) => !panel.contains(e)
        ) ?? (esMenu ? document.getElementById(panel.getAttribute('aria-labelledby') ?? '') : null))
      : null
    origenes.push(actual)
    if (panel instanceof HTMLElement) origenes.push(panel)
    // Una lista propia que ningún botón declara abrir: se sigue por el panel que la contiene.
    actual =
      boton ??
      (panel?.getAttribute('role') === 'listbox'
        ? (panel.parentElement?.closest(
            '[role="menu"], [role="listbox"], [role="dialog"], [data-confirmar]'
          ) ?? null)
        : null)
  }
  return origenes
}

/**
 * Puede recibir el foco: sigue en la página, a la vista y habilitado, y no está en un panel que se está
 * cerrando (se va a ir con él).
 */
function sigueDisponible(elemento: HTMLElement): boolean {
  return (
    elemento.isConnected &&
    !elemento.matches(':disabled') &&
    (elemento.checkVisibility?.({ visibilityProperty: true }) ?? true) &&
    !elemento.closest(
      ':is([role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"])[data-state="closed"]'
    )
  )
}

/**
 * Confirmación antes de una acción que no se deshace (reemplaza a `window.confirm`). Es basic
 * dialog de Material 3 sobre `alert-dialog`: acciones de texto y, si es destructiva, la que
 * confirma en el rol `error`.
 *
 * Controlado (`open`) a propósito: se dispara desde ítems de menú y botones sueltos, que no
 * pueden envolver un disparador. Para el uso imperativo (`await confirmar(...)`) está
 * `useConfirmar`.
 *
 * Teclado y foco: el foco arranca en «Cancelar», que es la opción segura; Tab queda atrapado
 * adentro; Escape cancela (todo eso lo da Radix); al cerrar, el foco vuelve al elemento que lo
 * tenía al abrir (si estaba en un menú, un popover o una hoja que se cerró, al botón que lo había
 * abierto). No se cierra al tocar el velo: hay que elegir.
 *
 * Si mientras se cerraba el foco ya pasó a otro lado, se queda ahí. Un campo con `autoFocus` que aparece
 * en el mismo paso en que se confirma no llega a tomarlo: la app lo enfoca un momento después.
 */
function DialogoConfirmar({
  open,
  onOpenChange,
  onConfirmar,
  titulo,
  descripcion,
  accion,
  cancelar,
  destructivo = false,
  className,
}: DialogoConfirmarProps) {
  const textos = useTextos()
  const sinDescripcion = descripcion === undefined || descripcion === null
  // Controlado y sin disparador, Radix no sabe adónde devolver el foco al cerrar (lo deja en
  // `body`). Se guarda el elemento que tenía el foco al abrir y se le devuelve. Se lee al recibir
  // `open` y no cuando el diálogo ya está montado: un menú que se cierra en ese mismo paso ya se
  // llevó el foco.
  const [origenes, setOrigenes] = React.useState<HTMLElement[]>([])
  // Distingue el foco adentro de este diálogo del de otra confirmación que quedó abierta abajo.
  const id = React.useId()
  const esPropio = (elemento?: HTMLElement) =>
    Boolean(elemento?.closest(`[data-confirmar="${CSS.escape(id)}"]`))
  const [abiertoAntes, setAbiertoAntes] = React.useState(false)
  if (open !== abiertoAntes) {
    setAbiertoAntes(open)
    const nuevos = open ? leerOrigenes() : []
    // Se volvió a abrir mientras terminaba de cerrarse (una confirmación detrás de otra): el foco
    // sigue adentro del diálogo y vale el origen de la primera vez.
    if (open && !esPropio(nuevos[0])) setOrigenes(nuevos)
  }
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        data-slot="dialogo-confirmar"
        data-confirmar={id}
        data-destructivo={destructivo || undefined}
        className={className}
        // El diálogo vive en un portal, pero los eventos de React suben por el árbol de
        // componentes: sin esto, un clic adentro llegaría al `onClick` de la tarjeta o fila que lo
        // abrió.
        onClick={(event) => event.stopPropagation()}
        // Con Enter apretado, la repetición de la tecla caía en «Cancelar» y cerraba el diálogo recién abierto.
        onKeyDown={(event) => {
          if (event.repeat && event.key === 'Enter') event.preventDefault()
        }}
        onOpenAutoFocus={(event) => {
          const contenido = event.currentTarget
          if (contenido instanceof Element) origenesDe.set(contenido, origenes)
          // Un campo con `autoFocus` que apareció en el mismo paso que la confirmación tomó el foco
          // después de leer los orígenes: va primero. No cuenta un contenedor de los orígenes: es la hoja
          // de abajo, que atajó el foco de un menú que se fue.
          const activo = document.activeElement
          if (!(activo instanceof HTMLElement) || activo === document.body) return
          if (esPropio(activo) || origenes.some((e) => activo.contains(e))) return
          const nuevos = [activo, ...origenes]
          setOrigenes(nuevos)
          if (contenido instanceof Element) origenesDe.set(contenido, nuevos)
        }}
        onCloseAutoFocus={(event) => {
          const destino = origenes.find(sigueDisponible)
          // El foco quedó suelto si no lo tiene nadie, `body`, un contenedor de quien lo tenía al abrir
          // o el panel de abajo. Si lo tiene otro elemento, se movió a propósito durante el cierre:
          // también una lista o un `main` que contiene al botón del menú.
          const activo = document.activeElement
          const suelto =
            !activo ||
            activo === document.body ||
            activo.contains(origenes[0] ?? null) ||
            (activo.matches('[role="dialog"], [role="alertdialog"], [role="menu"]') &&
              activo.contains(destino ?? null))
          if (destino && !suelto) {
            event.preventDefault()
            return
          }
          // El primero que lo tome: una lista o un panel propios pueden no ser enfocables, y ahí el foco se
          // perdería con la hoja de abajo abierta. Un menú abierto se lo pasa a uno de sus ítems.
          for (const origen of origenes.filter(sigueDisponible)) {
            origen.focus()
            if (!origen.contains(document.activeElement)) continue
            event.preventDefault()
            return
          }
        }}
        {...(sinDescripcion ? { 'aria-describedby': undefined } : {})}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{titulo}</AlertDialogTitle>
          {sinDescripcion ? null : <AlertDialogDescription>{descripcion}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelar ?? textos.cancelar}</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirmar} className={cn(destructivo && 'text-error')}>
            {accion ?? (destructivo ? textos.eliminar : textos.confirmar)}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/**
 * Uso imperativo: `const [dialogo, confirmar] = useConfirmar()`, se renderiza `{dialogo}` y
 * `if (await confirmar({ titulo, destructivo: true })) …`. La promesa resuelve `true` si se
 * confirma y `false` si se cancela (botón, Escape o un nuevo pedido que pisa al anterior).
 */
function useConfirmar(): [React.ReactNode, (opciones: OpcionesConfirmar) => Promise<boolean>] {
  const [pedido, setPedido] = React.useState<OpcionesConfirmar | null>(null)
  const [abierto, setAbierto] = React.useState(false)
  const resolver = React.useRef<((ok: boolean) => void) | null>(null)

  const confirmar = React.useCallback(
    (opciones: OpcionesConfirmar) =>
      new Promise<boolean>((resolve) => {
        // Un pedido nuevo cancela al que estaba abierto: nunca queda una promesa colgada.
        resolver.current?.(false)
        resolver.current = resolve
        setPedido(opciones)
        setAbierto(true)
      }),
    []
  )

  const cerrar = React.useCallback((ok: boolean) => {
    resolver.current?.(ok)
    resolver.current = null
    setAbierto(false)
  }, [])

  // Si el componente que lo usa se desmonta con el diálogo abierto, la promesa resuelve `false`.
  React.useEffect(() => () => resolver.current?.(false), [])

  const dialogo = pedido ? (
    <DialogoConfirmar
      {...pedido}
      open={abierto}
      onOpenChange={(open) => {
        if (!open) cerrar(false)
      }}
      onConfirmar={() => cerrar(true)}
    />
  ) : null

  return [dialogo, confirmar]
}

export { DialogoConfirmar, useConfirmar, type DialogoConfirmarProps, type OpcionesConfirmar }
