import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Los dos anchos que importan. `movil` es el que ⊥ se mira nunca ∴ el default. */
const MEDIDAS = {
  movil: { ancho: 390, alto: 780, etiqueta: '390 × 844 · móvil' },
  escritorio: { ancho: 900, alto: 580, etiqueta: '1280 × 800 · escritorio' },
} as const

interface Props {
  titulo: string
  children: ReactNode
  dispositivo?: keyof typeof MEDIDAS
  /** Qué tiene que pasar para llegar acá. Se dibuja sobre el frame. */
  nota?: string
}

/**
 * Un marco de dispositivo para ver una pantalla **a su tamaño real**.
 *
 * ## Por qué existe
 *
 * El ancho de móvil ⊥ se mira nunca: el navegador está maximizado y la app entra cómoda. El bug
 * de móvil aparece el día que alguien abre el teléfono, ⊥ mientras se escribe.
 *
 * Medido el 2026-09-20 en este repo: para ver el login a 390 px hubo que levantar el dev server,
 * abrir un Chromium por CDP y pedir un screenshot con `setViewportSize`. Funciona (🔗
 * `e2e/live-browser.mjs`) pero es una expedición ∴ ⊥ se hace seguido. Acá los dos anchos están
 * **siempre a la vista, al lado**.
 *
 * ⚠️ Es un marco, ⊥ un emulador: ⊥ hay touch, ⊥ hay Safari, ⊥ hay teclado virtual tapando medio
 * viewport. Para eso está el navegador real. Esto atrapa lo que se ve.
 */
export function DeviceFrame({ titulo, children, dispositivo = 'movil', nota }: Props) {
  const { ancho, alto, etiqueta } = MEDIDAS[dispositivo]

  return (
    <div className="flex shrink-0 flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4 px-1">
        <span className="text-sm font-semibold text-on-surface">{titulo}</span>
        <span className="font-mono text-[10px] uppercase tracking-wide text-on-surface-variant">
          {etiqueta}
        </span>
      </div>

      {nota && <p className="max-w-[390px] px-1 text-xs text-on-surface-variant">{nota}</p>}

      {/*
        `overflow-hidden` + alto fijo a propósito: si el contenido desborda, ! verse que desborda.
        Un frame que crece con su contenido ⊥ muestra el problema que existe para mostrar.
      */}
      <div
        className={cn(
          'overflow-hidden overflow-y-auto rounded-2xl border border-outline-variant bg-surface shadow-xl'
        )}
        style={{ width: ancho, height: alto }}
      >
        {children}
      </div>
    </div>
  )
}
