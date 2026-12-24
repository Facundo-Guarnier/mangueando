import * as React from 'react'

import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

type FormaEsqueleto = 'lista' | 'grilla' | 'tabla'

type EsqueletoListaProps = Omit<React.ComponentProps<'div'>, 'children'> & {
  /** Cuántas filas (o tarjetas) fantasma. Aproximá lo que se suele ver, no el máximo posible. */
  filas?: number
  /**
   * Forma del contenido real que reemplaza:
   * `lista` = tarjetas de una columna · `grilla` = tarjetas en grilla · `tabla` = tabla con
   * encabezado y columnas.
   */
  forma?: FormaEsqueleto
  /**
   * Solo en `tabla`: la cantidad de columnas o sus títulos. Con títulos, el encabezado los muestra
   * tal cual, así el paso a datos no cambia el ancho de las columnas. Por defecto, 4.
   */
  columnas?: number | readonly React.ReactNode[]
}

/** Cáscara de tarjeta: mismas esquinas y borde que una tarjeta real, un escalón sobre el fondo. */
const CASCARA = 'rounded-lg border border-outline-variant bg-surface-container-low'

/** Anchos de las barras de cada columna, para que las filas no se vean todas iguales. */
const ANCHOS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-1/3', 'w-5/6'] as const

/**
 * «Cargando, y ya sé qué forma va a tener».
 *
 * Por qué un esqueleto y no un spinner:
 * 1. Un spinner a pantalla completa tapa la parte de la pantalla que no depende de la consulta.
 * 2. El esqueleto reserva el lugar, así la página no salta cuando llegan los datos (eso es CLS).
 *
 * La cáscara es estática (`surface-container-low` con borde `outline-variant`, como las tarjetas
 * reales) y solo las barras de adentro respiran (`Skeleton`). El spinner sigue sirviendo para
 * acciones puntuales sin forma conocida, no para cargar una lista.
 *
 * Sin estado de carga, una lista que todavía no llegó se ve igual que una vacía de verdad: el
 * usuario lee «no tenés nada» y a los 200 ms aparecen sus datos.
 *
 * Es decorativo (`aria-hidden`): el anuncio de «cargando» lo hace quien lo usa, si hace falta.
 */
function EsqueletoLista({
  filas = 5,
  forma = 'lista',
  columnas = 4,
  className,
  ...props
}: EsqueletoListaProps) {
  const repetir = (n: number) => Array.from({ length: Math.max(0, n) }, (_, i) => i)

  if (forma === 'grilla') {
    return (
      <div
        data-slot="esqueleto-lista"
        data-forma="grilla"
        aria-hidden="true"
        className={cn(
          'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5',
          className
        )}
        {...props}
      >
        {repetir(filas).map((i) => (
          <div key={i} className={cn(CASCARA, 'flex h-32 flex-col gap-2.5 p-3')}>
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
            <Skeleton className="mt-auto h-3 w-1/3" />
          </div>
        ))}
      </div>
    )
  }

  if (forma === 'tabla') {
    const titulos = typeof columnas === 'number' ? null : columnas
    const cantidad = titulos ? titulos.length : (columnas as number)
    return (
      <div
        data-slot="esqueleto-lista"
        data-forma="tabla"
        aria-hidden="true"
        className={cn('w-full overflow-hidden', className)}
        {...props}
      >
        <table className="w-full text-m3-body-md">
          <thead>
            <tr className="border-b border-outline-variant">
              {repetir(cantidad).map((c) => (
                <th
                  key={c}
                  className="h-12 px-4 text-left align-middle text-m3-label-lg font-normal text-on-surface-variant"
                >
                  {titulos ? titulos[c] : <Skeleton className="h-3 w-16" />}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {repetir(filas).map((f) => (
              <tr key={f} className="border-b border-outline-variant last:border-0">
                {repetir(cantidad).map((c) => (
                  <td key={c} className="h-14 p-4 align-middle">
                    <Skeleton className={cn('h-4', ANCHOS[(f + c) % ANCHOS.length])} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  return (
    <div
      data-slot="esqueleto-lista"
      data-forma="lista"
      aria-hidden="true"
      className={cn('flex flex-col gap-3', className)}
      {...props}
    >
      {repetir(filas).map((i) => (
        <div key={i} className={cn(CASCARA, 'flex flex-col gap-2.5 p-3 sm:p-4')}>
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="mt-0.5 h-3 w-24" />
        </div>
      ))}
    </div>
  )
}

export { EsqueletoLista, type EsqueletoListaProps, type FormaEsqueleto }
