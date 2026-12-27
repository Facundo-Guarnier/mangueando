import * as React from 'react'
import { Eye, EyeOff } from 'lucide-react'

import { Input, type InputProps } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useTextos } from '@/lib/textos'
import { cn } from '@/lib/utils'

type CampoProps = Omit<InputProps, 'variant'> & {
  /** Etiqueta visible. Es el nombre accesible del campo (va enlazada por `htmlFor`). */
  etiqueta: React.ReactNode
  /** Texto de apoyo debajo del campo. */
  apoyo?: React.ReactNode
  /**
   * Error del campo: reemplaza al apoyo, lo pinta en `error`, marca `aria-invalid` y queda
   * enlazado con `aria-describedby`.
   */
  error?: React.ReactNode
  /**
   * Variante con etiqueta flotante de Material 3 (outlined): la etiqueta vive adentro del campo y
   * sube al borde con foco o con valor. Apagada por defecto, para que un tema que no es M3 no la
   * herede (D20). Siempre usa el alto de 56 px.
   */
  flotante?: boolean
  /** Solo en `flotante`: la etiqueta queda siempre arriba (fecha, hora: el control nunca está vacío). */
  etiquetaArriba?: boolean
  /** Campo de clave: agrega el botón para verla u ocultarla. */
  clave?: boolean
  /** Nombres accesibles del botón de la clave. Por defecto, `mostrarClave` y `ocultarClave` del contexto de textos. */
  textosClave?: { mostrar: string; ocultar: string }
  /** Clases del contenedor (las de `className` van al input). */
  containerClassName?: string
}

/**
 * Campo de texto con etiqueta: la única forma de armar uno en una pantalla (D20). Compone `input`
 * y `label` del registro, que no se usan sueltos.
 *
 * - Normal: etiqueta arriba, input (40 px o `size="lg"` 56 px) y texto de apoyo o error debajo.
 * - `flotante`: outlined de Material 3. El borde es un `<fieldset>` con `<legend>`: el navegador
 *   corta el borde donde va la etiqueta, así que no hace falta pintar un fondo detrás de ella y
 *   funciona sobre cualquier superficie.
 *
 * Accesibilidad: el nombre sale de la etiqueta (`htmlFor`), el apoyo y el error se enlazan con
 * `aria-describedby` y se anuncian con `aria-live="polite"`.
 */
function Campo({
  etiqueta,
  apoyo,
  error,
  flotante = false,
  etiquetaArriba = false,
  clave = false,
  textosClave: textosClaveProp,
  containerClassName,
  className,
  id,
  type,
  size,
  disabled,
  ...props
}: CampoProps) {
  const idPropio = React.useId()
  const idInput = id ?? `campo-${idPropio}`
  const idApoyo = `${idInput}-apoyo`
  const [visible, setVisible] = React.useState(false)
  const textosUi = useTextos()
  const textosClave = textosClaveProp ?? {
    mostrar: textosUi.mostrarClave,
    ocultar: textosUi.ocultarClave,
  }

  const hayError = error !== undefined && error !== null && error !== false && error !== ''
  const invalido = hayError || props['aria-invalid'] === true || props['aria-invalid'] === 'true'
  const texto = hayError ? error : apoyo
  const describedBy =
    [texto ? idApoyo : null, props['aria-describedby']].filter(Boolean).join(' ') || undefined

  const control = {
    ...props,
    id: idInput,
    disabled,
    type: clave ? (visible ? 'text' : 'password') : type,
    'aria-invalid': hayError ? true : props['aria-invalid'],
    'aria-describedby': describedBy,
  }

  const botonClave = clave ? (
    <button
      type="button"
      data-slot="campo-clave"
      aria-label={visible ? textosClave.ocultar : textosClave.mostrar}
      aria-pressed={visible}
      disabled={disabled}
      onClick={() => setVisible((v) => !v)}
      className="state-layer absolute top-1/2 right-1 flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-on-surface-variant focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-hidden disabled:pointer-events-none [&_svg]:size-5"
    >
      {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
    </button>
  ) : null

  const pie = texto ? (
    <p
      id={idApoyo}
      data-slot="campo-apoyo"
      aria-live="polite"
      className={cn(
        'text-m3-body-sm',
        flotante && 'px-4',
        hayError ? 'text-error' : 'text-on-surface-variant'
      )}
    >
      {texto}
    </p>
  ) : null

  if (!flotante) {
    return (
      <div
        data-slot="campo"
        data-error={hayError || undefined}
        className={cn('grid gap-1.5', containerClassName)}
      >
        <Label htmlFor={idInput} className={cn(invalido && 'text-error')}>
          {etiqueta}
        </Label>
        <div className="relative">
          <Input {...control} size={size} className={cn(clave && 'pr-12', className)} />
          {botonClave}
        </div>
        {pie}
      </div>
    )
  }

  // Flotante. La etiqueta sube con foco, con valor (`placeholder=" "` + `:placeholder-shown`), con
  // autocompletado o si se pide `etiquetaArriba`. Todo por CSS: el input es el `peer` y la etiqueta
  // y el borde van después de él.
  const arriba = etiquetaArriba ? 'arriba' : undefined
  return (
    <div
      data-slot="campo"
      data-flotante=""
      data-error={hayError || undefined}
      data-etiqueta={arriba}
      className={cn('group/campo grid gap-1', containerClassName)}
    >
      <div className="relative">
        <Input
          {...control}
          placeholder=" "
          size="lg"
          className={cn(
            'peer border-0 bg-transparent ring-0 focus-visible:ring-0',
            clave && 'pr-12',
            className
          )}
        />
        <Label
          htmlFor={idInput}
          className={cn(
            'pointer-events-none absolute top-1/2 left-4 max-w-[calc(100%-2rem)] -translate-y-1/2 truncate text-m3-body-lg leading-6 text-on-surface-variant transition-[top,font-size,line-height,color] duration-m3-short ease-m3-standard',
            // Arriba: sobre el borde, en tamaño chico.
            'peer-focus:top-0 peer-focus:text-m3-body-sm peer-focus:leading-4',
            'peer-not-placeholder-shown:top-0 peer-not-placeholder-shown:text-m3-body-sm peer-not-placeholder-shown:leading-4',
            'peer-autofill:top-0 peer-autofill:text-m3-body-sm peer-autofill:leading-4',
            'group-data-[etiqueta=arriba]/campo:top-0 group-data-[etiqueta=arriba]/campo:text-m3-body-sm group-data-[etiqueta=arriba]/campo:leading-4',
            invalido ? 'text-error' : 'peer-focus:text-primary',
            'peer-disabled:opacity-(--md-disabled-content)',
            clave && 'max-w-[calc(100%-4.5rem)]'
          )}
        >
          {etiqueta}
        </Label>
        <fieldset
          aria-hidden="true"
          className={cn(
            // La `legend` mide 12 px de alto y el borde superior pasa por su mitad: `-top-1.5`
            // deja ese borde justo en el borde del input.
            'pointer-events-none absolute inset-x-0 -top-1.5 bottom-0 m-0 min-w-0 rounded-xs border px-3 transition-[border-color] duration-m3-short ease-m3-standard peer-focus:border-2 peer-disabled:opacity-(--md-disabled-content)',
            invalido
              ? 'border-error'
              : 'border-outline peer-hover:border-on-surface peer-focus:border-primary',
            // El corte del borde: ancho 0 con la etiqueta abajo, el de la etiqueta arriba.
            '[&>legend]:max-w-[0.01px] peer-focus:[&>legend]:max-w-full peer-not-placeholder-shown:[&>legend]:max-w-full peer-autofill:[&>legend]:max-w-full group-data-[etiqueta=arriba]/campo:[&>legend]:max-w-full'
          )}
        >
          <legend className="invisible block h-3 overflow-hidden p-0 text-m3-body-sm whitespace-nowrap transition-[max-width] duration-m3-short ease-m3-standard">
            <span className="px-1">{etiqueta}</span>
          </legend>
        </fieldset>
        {botonClave}
      </div>
      {pie}
    </div>
  )
}

export { Campo, type CampoProps }
