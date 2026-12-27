import * as React from 'react'

import { cn } from '@/lib/utils'

/**
 * Lo único que cambia entre apps en el shell y en las pantallas sin sesión: logo y nombre.
 * La app arma este objeto una vez y se lo pasa a `AppShell` y a `PaginaEntrada`.
 */
type Marca = {
  /** Nombre visible de la app. */
  nombre: string
  /** URL de la imagen del logo, o un nodo (un `<svg>` en línea). */
  logo: string | React.ReactNode
  /**
   * La imagen ya trae su fondo y ocupa todo el cuadrado. Sin esto, el logo va al 75 % sobre un
   * cuadrado `primary-container`.
   */
  logoCompleto?: boolean
}

type TamanoLogo = 32 | 40 | 48

const TAMANOS: Record<TamanoLogo, string> = { 32: 'size-8', 40: 'size-10', 48: 'size-12' }
const INTERIOR: Record<TamanoLogo, string> = { 32: 'size-6', 40: 'size-7.5', 48: 'size-9' }

type LogoAppProps = Omit<React.ComponentProps<'span'>, 'children'> & {
  marca: Pick<Marca, 'logo' | 'logoCompleto'>
  /** 32 (barra de marca en compacto), 40 (drawer) o 48 (pantalla de entrada). */
  tamano?: TamanoLogo
}

/**
 * Logo de la app sobre un cuadrado de forma `sm`. Es decorativo (`aria-hidden`): el nombre de la
 * app va siempre al lado o en el nombre accesible del contenedor.
 */
function LogoApp({ marca, tamano = 40, className, ...props }: LogoAppProps) {
  const completo = marca.logoCompleto ?? false
  const interior = completo ? TAMANOS[tamano] : INTERIOR[tamano]
  return (
    <span
      data-slot="logo-app"
      aria-hidden="true"
      className={cn(
        'grid shrink-0 place-items-center overflow-hidden rounded-md',
        TAMANOS[tamano],
        !completo && 'bg-primary-container text-on-primary-container',
        className
      )}
      {...props}
    >
      {typeof marca.logo === 'string' ? (
        <img src={marca.logo} alt="" className={cn('block object-contain', interior)} />
      ) : (
        <span className={cn('grid place-items-center [&>svg]:size-full', interior)}>
          {marca.logo}
        </span>
      )}
    </span>
  )
}

type MarcaAppProps = Omit<React.ComponentProps<'div'>, 'children'> & {
  marca: Marca
  /**
   * `vertical`: logo arriba y nombre debajo, centrados (pantallas sin sesión).
   * `horizontal`: logo a la izquierda y nombre al lado (drawer, barra de marca).
   */
  orientacion?: 'vertical' | 'horizontal'
  tamano?: TamanoLogo
  /** Esconde el nombre (rail colapsado): queda solo el logo, con el nombre como `title`. */
  soloLogo?: boolean
}

/**
 * Logo y nombre de la app. Vertical: logo 48 y `title-lg` (anatomía §4). Horizontal: logo 40 y
 * `title-lg` truncado (drawer). El nombre no es un encabezado: el `h1` es de cada pantalla.
 */
function MarcaApp({
  marca,
  orientacion = 'vertical',
  tamano,
  soloLogo = false,
  className,
  ...props
}: MarcaAppProps) {
  const vertical = orientacion === 'vertical'
  return (
    <div
      data-slot="marca-app"
      title={soloLogo ? marca.nombre : undefined}
      className={cn(
        'flex min-w-0',
        vertical ? 'flex-col items-center gap-2 text-center' : 'items-center gap-3',
        className
      )}
      {...props}
    >
      <LogoApp marca={marca} tamano={tamano ?? (vertical ? 48 : 40)} />
      <span
        className={cn(
          'min-w-0 text-on-surface',
          tamano === 32 ? 'text-m3-title-md' : 'text-m3-title-lg',
          !vertical && 'truncate',
          soloLogo && 'sr-only'
        )}
      >
        {marca.nombre}
      </span>
    </div>
  )
}

export { MarcaApp, LogoApp, type Marca, type MarcaAppProps, type LogoAppProps, type TamanoLogo }
