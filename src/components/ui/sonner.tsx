import * as React from 'react'
import { Toaster as Sonner, type ToasterProps as SonnerProps } from 'sonner'

import { useTextos } from '@/lib/textos'

/**
 * Cómo declara el tema de la app su modo oscuro (D9):
 * - `clase`: el tema lo activa con la clase `.dark` en `<html>` (la app la pone y la saca).
 * - `media`: el tema sigue a `prefers-color-scheme` del sistema.
 */
type ModoOscuro = 'clase' | 'media'

const CONSULTA_OSCURO = '(prefers-color-scheme: dark)'

function suscribir(oscuro: ModoOscuro, avisar: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined
  if (oscuro === 'media') {
    const consulta = window.matchMedia(CONSULTA_OSCURO)
    consulta.addEventListener('change', avisar)
    return () => consulta.removeEventListener('change', avisar)
  }
  const observador = new MutationObserver(avisar)
  observador.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observador.disconnect()
}

function leerOscuro(oscuro: ModoOscuro): boolean {
  if (typeof window === 'undefined') return false
  return oscuro === 'media'
    ? window.matchMedia(CONSULTA_OSCURO).matches
    : document.documentElement.classList.contains('dark')
}

/** El modo vigente del documento según cómo lo declara el tema, y escuchando sus cambios. */
function useModoDelDocumento(oscuro: ModoOscuro): 'light' | 'dark' {
  const suscribirModo = React.useCallback(
    (avisar: () => void) => suscribir(oscuro, avisar),
    [oscuro]
  )
  const esOscuro = React.useSyncExternalStore(
    suscribirModo,
    () => leerOscuro(oscuro),
    () => false
  )
  return esOscuro ? 'dark' : 'light'
}

/** Hasta 600 px: por encima de la barra inferior y del botón flotante. */
const SOBRE_LO_FIJO = {
  bottom: 'max(calc(var(--barra-inferior-alto, 0px) + 16px), var(--flotante-alto, 0px))',
}
/** Más ancho: los 24 px de sonner, o por encima del botón flotante. */
const SOBRE_EL_FLOTANTE = { bottom: 'max(24px, var(--flotante-alto, 0px))' }

type ToasterProps = SonnerProps & {
  /**
   * Cómo declara el tema su modo oscuro: por la clase `.dark` del documento (default) o por
   * `prefers-color-scheme`. Si se pasa `theme`, manda `theme` y esto se ignora.
   */
  oscuro?: ModoOscuro
}

/**
 * Snackbar Material 3 sobre sonner: `inverse-surface`, forma `xs`, `shadow-m3-3`, acción en
 * `inverse-primary`. Un solo sistema de toasts (D11): sonner, sin Radix toast.
 *
 * No fija `theme`: lo toma del documento según `oscuro` y lo sigue cuando cambia, así los toasts
 * no quedan claros sobre una app oscura (ni al revés).
 *
 * Los textos que sonner trae en inglés pasan a castellano: el nombre de la ✕ sale del texto
 * `cerrar` del contexto de textos y el de la región, de `containerAriaLabel` (por defecto, `notificaciones` del contexto).
 *
 * La ✕ (`closeButton`) va adentro del aviso, al final de la fila, con una zona tocable de 40 px. La de
 * sonner mide 20 px y sobresale por la esquina. Los márgenes negativos evitan que estire el aviso.
 *
 * En el teléfono (600 px o menos) el aviso queda por encima de la barra inferior de `app-shell`: el
 * estilo base publica su alto en `--barra-inferior-alto` mientras está a la vista, y sin barra quedan
 * los 16 px de sonner. Una barra propia entra en la cuenta con `data-barra-inferior="true"` en
 * cualquier elemento. Un `mobileOffset` de la app reemplaza todo esto.
 *
 * En todos los anchos queda por encima de un botón flotante marcado con `data-flotante="true"` (el de
 * `selector-tema` ya lo trae): si no, el aviso lo tapa y no se puede tocar.
 *
 * Los colores van por las variables de sonner en `style` (y con `!` en las clases): el CSS de
 * sonner no está en ninguna capa, así que le gana a cualquier utilidad de Tailwind 4 sin `!`.
 */
function Toaster({
  oscuro = 'clase',
  theme,
  style,
  toastOptions,
  containerAriaLabel,
  mobileOffset = SOBRE_LO_FIJO,
  offset = SOBRE_EL_FLOTANTE,
  ...props
}: ToasterProps) {
  const modo = useModoDelDocumento(oscuro)
  const textos = useTextos()
  return (
    <Sonner
      theme={theme ?? modo}
      className="toaster"
      containerAriaLabel={containerAriaLabel ?? textos.notificaciones}
      mobileOffset={mobileOffset}
      offset={offset}
      style={
        {
          '--normal-bg': 'hsl(var(--md-inverse-surface))',
          '--normal-bg-hover': 'hsl(var(--md-inverse-surface))',
          '--normal-text': 'hsl(var(--md-inverse-on-surface))',
          '--normal-border': 'transparent',
          '--normal-border-hover': 'transparent',
          '--border-radius': 'var(--md-shape-xs)',
          fontFamily: 'var(--md-font)',
          ...style,
        } as React.CSSProperties
      }
      toastOptions={{
        closeButtonAriaLabel: textos.cerrar,
        ...toastOptions,
        classNames: {
          toast: 'text-m3-body-md! shadow-m3-3!',
          title: 'text-m3-body-md!',
          description: 'text-inverse-on-surface/80!',
          actionButton:
            'h-8! rounded-full! bg-transparent! px-3! text-m3-label-lg! text-inverse-primary!',
          cancelButton:
            'h-8! rounded-full! bg-transparent! px-3! text-m3-label-lg! text-inverse-on-surface!',
          closeButton:
            'static! order-last! -my-2.5! -me-2! size-10! shrink-0! transform-none! border-0! bg-transparent! text-inherit! hover:bg-current/8! focus-visible:ring-2! focus-visible:ring-current! [&_svg]:size-5!',
          ...toastOptions?.classNames,
        },
      }}
      {...props}
    />
  )
}

export { Toaster, type ToasterProps, type ModoOscuro }
export { toast } from 'sonner'
