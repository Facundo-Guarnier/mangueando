import * as React from 'react'

import { cn } from '@/lib/utils'

type PageShellProps = Omit<React.ComponentProps<'section'>, 'title'> & {
  /** Título de la pantalla (`h1`, solo texto, sin ícono). */
  title: React.ReactNode
  /** Una línea de contexto (conteo, email, estado), `body-md on-surface-variant`. */
  subtitle?: React.ReactNode
  /** Solo en pantallas de detalle: el `IconButton` de volver. */
  leading?: React.ReactNode
  /** A la derecha del título: como máximo un botón (la acción principal) e `IconButton`s. */
  actions?: React.ReactNode
  /**
   * Ancho máximo del contenido: `normal` (1280 px: listas, tablas, tableros) o `lectura`
   * (840 px: configuración, cuenta, formularios de una columna).
   */
  ancho?: 'normal' | 'lectura'
  /**
   * Reserva abajo el alto de la navigation bar (80 px + holgura + zona segura) en compacto
   * (< 600 px). Va en `true` cuando el `AppShell` muestra la barra inferior (3 o más destinos).
   * Con el teclado en pantalla abierto (`data-teclado="abierto"` en `<html>`, variante `teclado:`)
   * la barra se oculta y la reserva baja a 12 px.
   */
  barraInferior?: boolean
  /** Clases del contenedor de ancho máximo. */
  contentClassName?: string
  titleClassName?: string
  subtitleClassName?: string
}

/**
 * Encabezado y contenedor de una pantalla con sesión (anatomía §2). No va dentro de una card.
 *
 * Título `title-lg` en compacto, `headline-sm` desde 600 px y `headline-md` desde 1200 px.
 * Padding horizontal 12 (16 desde 600), superior 16 (20 desde 600) e inferior 24. Con un botón flotante en
 * la página (`data-flotante="true"`, como el de `selector-tema`), abajo deja además su lugar. Con la banda
 * de `pie-marca` debajo, el lugar de la barra lo deja ella: `barraInferior` no reserva nada.
 */
function PageShell({
  title,
  subtitle,
  leading,
  actions,
  ancho = 'normal',
  barraInferior = false,
  children,
  className,
  contentClassName,
  titleClassName,
  subtitleClassName,
  ...props
}: PageShellProps) {
  return (
    <section
      data-slot="page-shell"
      data-ancho={ancho}
      className={cn(
        'px-3 pt-4 pb-[max(1.5rem,var(--flotante-en-contenido,var(--flotante-alto,0px)))] min-[600px]:px-4 min-[600px]:pt-5',
        barraInferior &&
          'max-[600px]:pb-[max(calc(var(--barra-en-contenido,var(--barra-inferior-alto,calc(env(safe-area-inset-bottom)+5rem)))+1.5rem),var(--flotante-en-contenido,var(--flotante-alto,0px)))] max-[600px]:teclado:pb-3',
        className
      )}
      {...props}
    >
      <div
        className={cn(
          'mx-auto w-full',
          ancho === 'lectura' ? 'max-w-210' : 'max-w-7xl',
          contentClassName
        )}
      >
        <header className="mb-4 flex min-h-12 items-start justify-between gap-3 text-on-surface max-[600px]:flex-wrap">
          <div
            className={cn(
              'flex min-w-0 items-start gap-2',
              // Lo mínimo para el título, en compacta: si las acciones no se lo dejan, bajan de renglón.
              leading
                ? 'max-[600px]:flex-[1_1_min(50%,10rem)]'
                : 'max-[600px]:flex-[1_1_min(50%,7rem)]'
            )}
          >
            {leading ? <div className="shrink-0">{leading}</div> : null}
            <div className="min-w-0 self-center">
              <h1
                className={cn(
                  'text-m3-title-lg [overflow-wrap:anywhere] text-on-surface min-[600px]:text-m3-headline-sm min-[1200px]:text-m3-headline-md',
                  titleClassName
                )}
              >
                {title}
              </h1>
              {subtitle ? (
                <p
                  className={cn(
                    'mt-0.5 text-m3-body-md text-on-surface-variant',
                    subtitleClassName
                  )}
                >
                  {subtitle}
                </p>
              ) : null}
            </div>
          </div>
          {actions ? (
            <div className="flex shrink-0 items-center gap-2 max-[600px]:ml-auto max-[600px]:max-w-full max-[600px]:flex-wrap max-[600px]:justify-end">
              {actions}
            </div>
          ) : null}
        </header>
        <div className="w-full">{children}</div>
      </div>
    </section>
  )
}

export { PageShell, type PageShellProps }
