import * as React from 'react'
import { createLucideIcon, Globe } from 'lucide-react'

import { cn } from '@/lib/utils'
import { useTextos, type TextosUi } from '@/lib/textos'
import { Button } from '@/components/ui/button'

/**
 * Ícono de GitHub. `lucide-react` 1.x no trae íconos de marca: se recrea con `createLucideIcon`
 * (trazo de la última versión 0.x de lucide), con el mismo contrato que el resto de los íconos.
 */
const IconoGitHub = createLucideIcon('github', [
  [
    'path',
    {
      d: 'M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4',
      key: 'tonef',
    },
  ],
  ['path', { d: 'M9 18c-4.51 2-5-2-7-2', key: '9comsn' }],
])

type PieMarcaProps = Omit<React.ComponentProps<'footer'>, 'children'> & {
  /**
   * `suelto` (por defecto): sin fondo, para debajo de una card (`pagina-entrada`).
   * `banda`: el pie de una página, a todo el ancho, con línea arriba y fondo `surface`. Va en `app-shell`,
   * prop `pie`. Desde 360 px de ancho entra en un renglón, con una marca corta.
   */
  variante?: 'suelto' | 'banda'
  /** Nombre de la app. */
  nombre: React.ReactNode
  /** Versión de la app, sin la «v» (`1.4.0`). Sin ella no hay chip. */
  version?: string
  /** Marca que firma la app: el botón «Más proyectos en <nombre>» lleva a `url`. */
  marca: { nombre: string; url: string }
  /** Repositorio del código. Sin él no se muestra el botón «Código». */
  repoUrl?: string
  /**
   * Imagen de la firma (PNG o SVG con fondo TRANSPARENTE). Se usa como máscara y se pinta en
   * `on-surface` al 40 %: sigue al tema de la app (claro, oscuro o un `.dark` anidado) sin
   * invertir colores. Sin ella no hay firma.
   */
  firmaSrc?: string
  /** Textos. Por defecto, los de `useTextos().pieMarca`. */
  textos?: Partial<TextosUi['pieMarca']>
}

/** Línea vertical entre los grupos de la banda. */
const Divisor = () => (
  <span
    aria-hidden="true"
    data-slot="pie-marca-divisor"
    className="hidden h-5 w-px shrink-0 bg-outline-variant @min-[40rem]/pie:block"
  />
)

/**
 * Relleno de la banda. Abajo, lo que tapen la barra inferior y el botón flotante (los publica el estilo
 * base). Desde 840 px el botón queda al costado del contenido y no debajo.
 */
const RELLENO_BANDA =
  'px-2 pt-2 pb-[calc(var(--barra-inferior-alto,0px)+0.5rem)] min-[600px]:px-4 max-[840px]:pb-[max(calc(var(--barra-inferior-alto,0px)+0.5rem),var(--flotante-alto,0px))] min-[840px]:in-[:root:has([data-flotante=true])]:px-22'

/**
 * Pie de marca: nombre de la app con el chip de versión (`primary-container`), «Más proyectos en
 * <marca>», «Código» con el ícono de GitHub y la firma. Los enlaces abren en otra pestaña
 * (`noopener noreferrer`). No se imprime.
 *
 * Cuando falta ancho:
 * - `suelto`: en compacto (< 600 px), «By <marca>».
 * - `banda`: cuenta el ancho libre del pie, sin su relleno, y no el de la ventana (con el cajón de
 *   `app-shell` abierto es mucho más angosto). «Más proyectos en» desde 60rem, 960 px con la letra normal
 *   (antes, «By»); los divisores y la palabra «Código», desde 40rem; el nombre de la app, desde 35rem. El
 *   nombre y «Código» los sigue leyendo un lector de pantalla. Desde 40rem va siempre en un renglón: si
 *   falta lugar se achica la firma y después se cortan los nombres con «…». Con un `selector-tema`
 *   flotante en la página, deja libre su lugar: al final de la página no tapa nada. Necesita un
 *   padre con ancho definido: no toma el de su contenido.
 */
function PieMarca({
  variante = 'suelto',
  nombre,
  version,
  marca,
  repoUrl,
  firmaSrc,
  textos,
  className,
  ...props
}: PieMarcaProps) {
  const t = { ...useTextos().pieMarca, ...textos }
  const banda = variante === 'banda'
  const partes = (
    <>
      <div className="flex min-w-0 items-center gap-2 text-on-surface">
        <span
          className={cn(
            'min-w-0 text-m3-title-sm',
            banda && '@max-[35rem]/pie:sr-only @min-[40rem]/pie:truncate'
          )}
        >
          {nombre}
        </span>
        {version ? (
          <span
            data-slot="pie-marca-version"
            className="shrink-0 rounded-full bg-primary-container px-2 py-0.5 font-mono text-m3-label-sm whitespace-nowrap text-on-primary-container"
          >
            {t.version(version)}
          </span>
        ) : null}
      </div>
      {banda ? <Divisor /> : null}
      <div
        className={cn(
          'flex max-w-full flex-wrap items-center justify-center',
          banda &&
            'min-w-0 gap-x-1 @min-[35rem]/pie:gap-x-4 @min-[40rem]/pie:shrink @min-[40rem]/pie:flex-nowrap'
        )}
      >
        <Button
          asChild
          variant="outline"
          className={cn(
            // Rectángulo con fondo. 32 o 36 px visuales; el `after:` extiende el área táctil a 40.
            "h-8 max-w-full gap-1 rounded-md border-outline-variant bg-surface-container-high px-2 py-1 text-m3-label-md text-on-surface-variant after:absolute after:inset-x-0 after:-inset-y-1 after:content-['']",
            banda
              ? 'min-w-0 shrink @min-[35rem]/pie:h-9 @min-[35rem]/pie:gap-2 @min-[35rem]/pie:px-3 @min-[35rem]/pie:text-m3-label-lg'
              : 'min-[600px]:h-9 min-[600px]:gap-2 min-[600px]:px-3 min-[600px]:text-m3-label-lg'
          )}
        >
          <a href={marca.url} target="_blank" rel="noopener noreferrer">
            <Globe aria-hidden="true" />
            <span className="flex min-w-0 gap-1">
              <span
                className={cn('hidden', banda ? '@min-[60rem]/pie:inline' : 'min-[600px]:inline')}
              >
                {t.masProyectosEn}
              </span>
              <span className={banda ? '@min-[60rem]/pie:hidden' : 'min-[600px]:hidden'}>
                {t.por}
              </span>
              <strong className="truncate text-on-surface">{marca.nombre}</strong>
            </span>
          </a>
        </Button>
        {repoUrl ? (
          <>
            {banda ? <Divisor /> : null}
            <Button
              asChild
              variant="text"
              className={cn(
                'gap-1 px-3 text-on-surface-variant',
                // El relleno del botón no se ve: sin el margen queda más lejos de sus vecinos que el resto.
                banda ? '@min-[35rem]/pie:-mx-2 @min-[35rem]/pie:gap-2' : 'min-[600px]:gap-2'
              )}
            >
              <a href={repoUrl} target="_blank" rel="noopener noreferrer" title={t.verCodigo}>
                <IconoGitHub aria-hidden="true" />
                <span className={cn(banda && '@max-[40rem]/pie:sr-only')}>{t.codigo}</span>
              </a>
            </Button>
          </>
        ) : null}
      </div>
      {firmaSrc ? (
        <span
          data-slot="pie-marca-firma"
          role="img"
          aria-label={marca.nombre}
          className={cn(
            'relative inline-block h-10 max-w-full opacity-40 transition-opacity duration-m3-short ease-m3-standard not-forced-colors:hover:opacity-70 forced-colors:opacity-100',
            // En compacto, la base chica es la que decide si entra en el renglón; después crece hasta su
            // ancho. En un solo renglón, la firma cede antes que los nombres.
            banda &&
              '@max-[35rem]/pie:-ml-2 @max-[35rem]/pie:h-8 @max-[35rem]/pie:max-w-max @max-[35rem]/pie:flex-[1_1_1.75rem] @max-[35rem]/pie:overflow-hidden @min-[40rem]/pie:-my-1 @min-[40rem]/pie:h-12 @min-[40rem]/pie:min-w-7 @min-[40rem]/pie:shrink-[9999]'
          )}
        >
          {/* Invisible: solo da el ancho según la proporción de la imagen. */}
          <img
            src={firmaSrc}
            alt=""
            className={cn('invisible h-full w-auto', banda && '@max-[35rem]/pie:max-w-none')}
          />
          <span
            aria-hidden="true"
            // En alto contraste el navegador iguala `bg-*` al fondo de la página: va un color del sistema.
            className="absolute inset-0 bg-on-surface mask-contain mask-center mask-no-repeat forced-colors:bg-[CanvasText]"
            style={{ maskImage: `url("${firmaSrc}")`, WebkitMaskImage: `url("${firmaSrc}")` }}
          />
        </span>
      ) : null}
    </>
  )
  return (
    <footer
      data-slot="pie-marca"
      data-variante={variante}
      className={cn(
        // `relative`: contiene los textos `sr-only`, que si no desplazan la página cuando la app
        // desplaza dentro de un contenedor.
        'relative w-full text-on-surface-variant print:hidden',
        banda
          ? [
              '@container/pie [contain-intrinsic-inline-size:18rem] border-t border-outline-variant bg-surface',
              RELLENO_BANDA,
            ]
          : 'flex flex-wrap items-center justify-center gap-x-4 gap-y-1',
        className
      )}
      {...props}
    >
      {banda ? (
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 @min-[35rem]/pie:gap-x-4 @min-[40rem]/pie:flex-nowrap">
          {partes}
        </div>
      ) : (
        partes
      )}
    </footer>
  )
}

export { PieMarca, type PieMarcaProps }
