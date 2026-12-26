import * as React from 'react'
import * as RadioGroupPrimitive from '@radix-ui/react-radio-group'
import { Check, Moon, Palette, RotateCcw, Sun, SunMoon, X } from 'lucide-react'

import { cn } from '@/lib/utils'
import { useTextos, type TextosUi } from '@/lib/textos'
import { useTema } from '@/lib/proveedor-tema'
import type { ModoTema } from '@/lib/tema-dinamico'
import { Button } from '@/components/ui/button'
import { Fab } from '@/components/ui/fab'
import { IconButton } from '@/components/ui/icon-button'
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { RadioGroup } from '@/components/ui/radio-group'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

type SelectorTemaProps = Omit<React.ComponentProps<'div'>, 'children'> & {
  /**
   * El botón es un `fab` circular, fijo abajo a la derecha, por encima de la barra inferior si la hay. Va una sola
   * vez (en `app-shell`, prop `flotante`), y no en una app cuyas pantallas ya tengan su `fab`.
   */
  flotante?: boolean
  /**
   * Hacia dónde abre el panel, si ahí entra. `arriba` para un botón al pie de la pantalla. Por defecto,
   * `abajo`; con `flotante`, `arriba`.
   */
  lado?: 'abajo' | 'arriba'
  /** Borde del botón con el que se alinea el panel, si así entra. */
  alineacion?: 'inicio' | 'fin'
  /** Variante del botón que abre el panel. No se usa con `flotante`. */
  variante?: 'standard' | 'filled' | 'tonal' | 'outlined'
  /** Panel abierto al montar (catálogo, pruebas). Por defecto, cerrado. */
  abiertoInicial?: boolean
  /** Textos. Por defecto, los de `useTextos().selectorTema`. */
  textos?: Partial<TextosUi['selectorTema']>
}

/**
 * Selector de tema: un icon button (o un `fab`, con `flotante`) que abre un panel con el modo (segmented
 * button claro, oscuro, sistema), las semillas de color (círculos con semántica de radio) y «Restablecer
 * tema». Si el usuario no eligió color, marca el del tema de la app (`ProveedorTema semillaDelTema`).
 *
 * La lógica vive en `ProveedorTema` (`@/lib/proveedor-tema`): este componente solo la muestra, y
 * necesita el proveedor más arriba. El color de cada círculo es el de su semilla: es un DATO de la
 * app (las semillas llegan por `ProveedorTema semillas={…}`), así que va por `style`, en la variable
 * `--selector-tema-semilla`. El resto, en roles M3. Cada círculo mide 40 con capa de estado y un
 * área táctil de 48 (`after:-inset-1`, con `gap-2` entre círculos).
 *
 * El panel es un `popover` no modal (`aria-expanded` en el botón): al abrir, el foco entra al panel; se
 * cierra con Escape o con la ✕ (el foco vuelve al botón), o con un clic afuera. Va en un portal, así que no lo
 * recorta una hoja, un diálogo ni otro contenedor con desplazamiento, y entra siempre en la pantalla: si
 * con `lado` y `alineacion` no entra, se corre de costado, abre del otro lado o se desplaza por dentro.
 * Para evitar el parpadeo al cargar, ver `scriptAntiParpadeo()` en `@/lib/tema-dinamico`. No se imprime.
 */
function SelectorTema({
  flotante = false,
  lado = flotante ? 'arriba' : 'abajo',
  alineacion = 'fin',
  variante = 'standard',
  abiertoInicial = false,
  textos,
  className,
  ...props
}: SelectorTemaProps) {
  const { cerrar, selectorTema } = useTextos()
  const t = { ...selectorTema, ...textos }
  const {
    modo,
    setModo,
    semilla,
    semillaDelTema,
    setSemilla,
    semillas,
    restablecer,
    esPorDefecto,
  } = useTema()
  const [abierto, setAbierto] = React.useState(abiertoInicial)
  // Con `abiertoInicial` nadie pidió el panel: al montar no se lleva el foco de la página.
  const tomaElFoco = React.useRef(!abiertoInicial)
  const boton = React.useRef<HTMLButtonElement>(null)
  const titulo = React.useRef<HTMLParagraphElement>(null)
  const id = React.useId()

  /** El botón se deshabilita al usarlo: el foco pasa al título del panel. */
  const restablecerTema = () => {
    restablecer()
    titulo.current?.focus()
  }

  // La semilla activa puede venir con otra capitalización que la del preset.
  const activa = (semilla ?? semillaDelTema)?.toLowerCase()
  const valorSemilla = semillas.find((s) => s.semilla.toLowerCase() === activa)?.semilla ?? ''

  return (
    <div
      data-slot="selector-tema"
      data-flotante={flotante || undefined}
      className={cn(
        'inline-block print:hidden',
        flotante &&
          // `width-before-scroll-bar` (de Radix) evita que salte cuando un diálogo saca la barra de
          // desplazamiento. Con el teclado en pantalla se oculta, como la barra inferior.
          'width-before-scroll-bar fixed right-4 bottom-[calc(max(var(--barra-inferior-alto,0px),env(safe-area-inset-bottom))+1rem)] z-40 teclado:hidden',
        className
      )}
      {...props}
    >
      <Popover open={abierto} onOpenChange={setAbierto}>
        {/* Mide lo mismo que el botón aunque la raíz quede estirada (un `flex` con `items-stretch`). */}
        <div data-slot="selector-tema-ancla" className="inline-flex">
          <PopoverTrigger asChild>
            {flotante ? (
              <Fab
                ref={boton}
                color="surface"
                // Circular, y no la forma del `fab`: es un control de la app, no la acción de la pantalla.
                className={cn(
                  'rounded-full border',
                  abierto
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-outline-variant bg-surface-bright'
                )}
                icon={<Palette aria-hidden="true" />}
                aria-label={t.abrir}
                aria-haspopup={undefined}
              />
            ) : (
              <IconButton
                ref={boton}
                variant={variante}
                aria-label={t.abrir}
                aria-haspopup={undefined}
              >
                <Palette aria-hidden="true" />
              </IconButton>
            )}
          </PopoverTrigger>
        </div>
        <PopoverContent
          data-slot="selector-tema-panel"
          role="group"
          aria-labelledby={`${id}-titulo`}
          side={lado === 'abajo' ? 'bottom' : 'top'}
          align={alineacion === 'fin' ? 'end' : 'start'}
          className="relative w-80 print:hidden"
          onOpenAutoFocus={(e) => {
            if (!tomaElFoco.current) e.preventDefault()
            tomaElFoco.current = true
          }}
          // Radix no devuelve el foco si antes pasó por el botón con el panel abierto.
          onEscapeKeyDown={() => boton.current?.focus()}
        >
          <p
            ref={titulo}
            id={`${id}-titulo`}
            tabIndex={-1}
            className="self-start rounded-xs text-m3-title-sm focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-hidden"
          >
            {t.titulo}
          </p>

          <div className="flex flex-col gap-2">
            <span id={`${id}-modo`} className="text-m3-label-lg text-on-surface-variant">
              {t.modo}
            </span>
            <ToggleGroup
              type="single"
              variant="segmented"
              value={modo}
              onValueChange={(v) => {
                if (v) setModo(v as ModoTema)
              }}
              aria-labelledby={`${id}-modo`}
              className="w-full"
            >
              <ToggleGroupItem value="claro" className="flex-1">
                <Sun aria-hidden="true" />
                {t.claro}
              </ToggleGroupItem>
              <ToggleGroupItem value="oscuro" className="flex-1">
                <Moon aria-hidden="true" />
                {t.oscuro}
              </ToggleGroupItem>
              <ToggleGroupItem value="sistema" className="flex-1">
                <SunMoon aria-hidden="true" />
                {t.sistema}
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          {semillas.length > 0 ? (
            <div className="flex flex-col gap-2">
              <span id={`${id}-color`} className="text-m3-label-lg text-on-surface-variant">
                {t.color}
              </span>
              <RadioGroup
                value={valorSemilla}
                onValueChange={setSemilla}
                aria-labelledby={`${id}-color`}
                orientation="horizontal"
                className="flex flex-wrap gap-2"
              >
                {semillas.map((s) => (
                  <RadioGroupPrimitive.Item
                    key={s.id}
                    value={s.semilla}
                    aria-label={s.nombre}
                    title={s.nombre}
                    data-slot="selector-tema-semilla"
                    style={{ '--selector-tema-semilla': s.semilla } as React.CSSProperties}
                    className="state-layer flex size-10 items-center justify-center rounded-full bg-(--selector-tema-semilla) text-on-surface outline-hidden after:absolute after:-inset-1 after:rounded-full after:content-[''] cursor-pointer ring-offset-2 ring-offset-surface-container-high transition-shadow duration-m3-short ease-m3-standard focus-visible:ring-2 focus-visible:ring-primary data-[state=checked]:not-focus-visible:ring-2 data-[state=checked]:not-focus-visible:ring-on-surface"
                  >
                    <RadioGroupPrimitive.Indicator className="flex size-5 items-center justify-center rounded-full bg-surface-container-high text-on-surface">
                      <Check aria-hidden="true" className="size-3.5" />
                    </RadioGroupPrimitive.Indicator>
                  </RadioGroupPrimitive.Item>
                ))}
              </RadioGroup>
            </div>
          ) : null}

          <Button
            variant="text"
            className="self-end"
            disabled={esPorDefecto}
            onClick={restablecerTema}
          >
            <RotateCcw aria-hidden="true" />
            {t.restablecer}
          </Button>

          {/* Última en el orden del teclado, como la ✕ de `dialog`: al abrir, el foco va al modo. */}
          <PopoverClose asChild>
            <IconButton
              aria-label={cerrar}
              className="absolute top-1.5 right-1 [&_svg]:size-4"
              onClick={() => boton.current?.focus()}
            >
              <X aria-hidden="true" />
            </IconButton>
          </PopoverClose>
        </PopoverContent>
      </Popover>
    </div>
  )
}

export { SelectorTema, type SelectorTemaProps }
