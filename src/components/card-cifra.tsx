import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'

import { cn } from '@/lib/utils'
import { cardVariants } from '@/components/ui/card'

type NivelProyeccion = 'normal' | 'advertencia' | 'error'

type CardCifraProps = Omit<React.ComponentProps<'div'>, 'title'> & {
  /** Rótulo (`label-lg`, `on-surface-variant`). */
  titulo: React.ReactNode
  /** La cifra principal (`headline-md`, números tabulares). */
  valor: React.ReactNode
  /** Aclaración de la cifra («usado», «ms»), a su lado en `body-md`. */
  unidad?: React.ReactNode
  /** La cifra es un texto largo: baja a `title-lg` para que entre. */
  texto?: boolean
  /** A la derecha del rótulo: un `Badge` de nivel (ícono y texto, nunca solo color). */
  etiqueta?: React.ReactNode
  /** Una línea de apoyo (`body-sm`, `on-surface-variant`). */
  apoyo?: React.ReactNode
  /** Proyección u otro dato calculado, con su nivel. */
  proyeccion?: { texto: React.ReactNode; nivel?: NivelProyeccion; icono?: React.ReactNode }
  /** Variante de la card. Por defecto `tonal` (apoya directo sobre la página). */
  variant?: 'filled' | 'tonal' | 'elevated' | 'outlined'
  /**
   * Si se pasa, la card entera es ese elemento enlace (un `<a href>` o el `Link` de la app), con
   * capa de estado. Va sin hijos: la card le pone el contenido. Es el mecanismo de `asChild`.
   */
  enlace?: React.ReactElement
  /** Progreso, tendencia u otro contenido entre la cifra y el apoyo. */
  children?: React.ReactNode
}

const COLOR_NIVEL: Record<NivelProyeccion, string> = {
  normal: 'text-on-surface',
  advertencia: 'text-estado-advertencia',
  error: 'text-error',
}

/**
 * Card de cifra del patrón «panel»: rótulo, cifra `headline-md`, contenido (progreso, tendencia),
 * apoyo `body-sm` y proyección. El nivel se dice con una etiqueta (ícono y texto) o con el ícono
 * de la proyección, nunca solo con color.
 */
function CardCifra({
  titulo,
  valor,
  unidad,
  texto = false,
  etiqueta,
  apoyo,
  proyeccion,
  variant = 'tonal',
  enlace,
  children,
  className,
  ...props
}: CardCifraProps) {
  const cuerpo = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-m3-label-lg [overflow-wrap:anywhere] text-on-surface-variant">
          {titulo}
        </p>
        {etiqueta}
      </div>
      <p
        data-slot="card-cifra-valor"
        className={cn(
          'flex items-baseline gap-2 [overflow-wrap:anywhere] text-on-surface tabular-nums',
          texto ? 'py-1 text-m3-title-lg' : 'text-m3-headline-md'
        )}
      >
        {valor}
        {unidad ? <span className="text-m3-body-md text-on-surface-variant">{unidad}</span> : null}
      </p>
      {children ? <div className="my-1">{children}</div> : null}
      {apoyo ? (
        <p className="text-m3-body-sm [overflow-wrap:anywhere] text-on-surface-variant">{apoyo}</p>
      ) : null}
      {proyeccion ? (
        <p
          data-slot="card-cifra-proyeccion"
          data-nivel={proyeccion.nivel ?? 'normal'}
          className={cn(
            'flex items-center gap-2 text-m3-body-sm [&_svg]:size-4.5 [&_svg]:shrink-0',
            COLOR_NIVEL[proyeccion.nivel ?? 'normal']
          )}
        >
          {proyeccion.icono}
          {proyeccion.texto}
        </p>
      ) : null}
    </>
  )

  const clases = cn(
    cardVariants({ variant }),
    'flex min-w-0 flex-col gap-1 p-4 no-underline',
    enlace &&
      'state-layer cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary',
    className
  )

  if (enlace && React.isValidElement(enlace)) {
    return (
      <Slot data-slot="card-cifra" className={clases} {...props}>
        {React.cloneElement(enlace as React.ReactElement<{ children?: React.ReactNode }>, {
          children: cuerpo,
        })}
      </Slot>
    )
  }
  return (
    <div data-slot="card-cifra" className={clases} {...props}>
      {cuerpo}
    </div>
  )
}

type CifraTendenciaProps = Omit<React.ComponentProps<'div'>, 'children'> & {
  /** Valores en orden cronológico; el último es «hoy» y va en `primary`. */
  valores: number[]
  /** Descripción para lectores de pantalla (el gráfico es una imagen). */
  etiqueta: string
  /** Texto debajo de las barras (por ejemplo «Últimos 14 días»). */
  leyenda?: React.ReactNode
}

/**
 * Barritas de tendencia para meter dentro de una `CardCifra`: una barra por valor, todas en
 * `outline-variant` y la última en `primary`. Es una imagen (`role="img"`) con su `etiqueta`.
 */
function CifraTendencia({ valores, etiqueta, leyenda, className, ...props }: CifraTendenciaProps) {
  const maximo = Math.max(1, ...valores)
  const ancho = valores.length * 6
  return (
    <div
      data-slot="cifra-tendencia"
      className={cn('mt-1 flex flex-col gap-1', className)}
      {...props}
    >
      <svg
        role="img"
        aria-label={etiqueta}
        viewBox={`0 0 ${Math.max(ancho, 1)} 24`}
        preserveAspectRatio="none"
        className="block h-6 w-full"
      >
        {valores.map((v, i) => {
          const alto = Math.max(1, (Math.max(0, v) / maximo) * 24)
          return (
            <rect
              // El índice es la identidad: la serie es una ventana de días fija.
              key={i}
              x={i * 6 + 1}
              y={24 - alto}
              width={4}
              height={alto}
              rx={1}
              className={i === valores.length - 1 ? 'fill-primary' : 'fill-outline-variant'}
            />
          )
        })}
      </svg>
      {leyenda ? <p className="text-m3-body-sm text-on-surface-variant">{leyenda}</p> : null}
    </div>
  )
}

export {
  CardCifra,
  CifraTendencia,
  type CardCifraProps,
  type CifraTendenciaProps,
  type NivelProyeccion,
}
