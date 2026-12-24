import * as React from 'react'
import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useTextos, type CausaError } from '@/lib/textos'
import { cn } from '@/lib/utils'

/**
 * Las causas que **cambian qué puede hacer el usuario**. No es una taxonomía de errores HTTP: es
 * la lista de respuestas distintas que tiene sentido dar. La clasificación (qué código del backend
 * es qué causa) la hace la app: el registro no conoce el backend.
 *
 * Un «Reintentar» que no puede funcionar es peor que no ofrecerlo: el usuario lo aprieta, falla
 * igual y no entiende qué pasó. Sin permiso va a fallar siempre, y lo que no existe no va a
 * aparecer por insistir.
 */
const REINTENTABLE: Record<CausaError, boolean> = {
  'sin-conexion': true,
  servidor: true,
  'sin-permiso': false,
  'no-existe': false,
  desconocida: true,
}

function mensajeTecnico(error: unknown): string | null {
  if (typeof error === 'string') return error || null
  if (error && typeof error === 'object' && 'message' in error) {
    const m = (error as { message: unknown }).message
    return typeof m === 'string' && m ? m : null
  }
  return null
}

type EstadoErrorProps = Omit<React.ComponentProps<'output'>, 'children'> & {
  /** Causa ya clasificada por la app. Por defecto, `desconocida`. */
  causa?: CausaError
  /** Reemplaza el título de la causa, para cuando la pantalla sabe algo más concreto. */
  mensaje?: React.ReactNode
  /** Reemplaza la segunda línea de la causa. */
  detalle?: React.ReactNode
  /** El error original. Si trae `message` (o es un texto), va plegado en «Detalle técnico». */
  error?: unknown
  /** Solo se muestra el botón si la causa es reintentable y se pasa esta función. */
  onReintentar?: () => void
}

/**
 * «La consulta falló». Va **antes** que el vacío en la pantalla.
 *
 * Una causa por respuesta distinta, nunca un «algo salió mal» único: causas distintas piden
 * acciones distintas. La segunda línea no es relleno: contesta la pregunta real del usuario,
 * ¿perdí mis datos?
 *
 * Se anuncia con `aria-live="polite"` y no con `role="alert"`: `alert` interrumpe al lector de
 * pantalla, y una carga fallida no es una emergencia.
 *
 * No reemplaza a un `ErrorBoundary`: ese atrapa un error de render. Esto es el estado de una
 * consulta que devolvió error, con el componente vivo.
 */
function EstadoError({
  causa = 'desconocida',
  mensaje,
  detalle,
  error,
  onReintentar,
  className,
  ...props
}: EstadoErrorProps) {
  const textos = useTextos().estado
  const { titulo, detalle: detalleCausa } = textos.causas[causa]
  const puedeReintentar = REINTENTABLE[causa] && Boolean(onReintentar)
  const Icono = causa === 'sin-conexion' ? WifiOff : AlertTriangle
  const tecnico = mensajeTecnico(error)

  return (
    <output
      data-slot="estado-error"
      data-causa={causa}
      aria-live="polite"
      className={cn('flex flex-col items-center justify-center px-4 py-20 text-center', className)}
      {...props}
    >
      <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-error-container text-on-error-container">
        <Icono className="size-8" aria-hidden="true" />
      </div>
      <p className="text-m3-title-md text-on-surface">{mensaje ?? titulo}</p>
      <p className="mt-1 max-w-sm text-m3-body-md text-on-surface-variant">
        {detalle ?? detalleCausa}
      </p>

      {puedeReintentar ? (
        <Button variant="tonal" className="mt-6" onClick={onReintentar}>
          <RefreshCw aria-hidden="true" />
          {textos.reintentar}
        </Button>
      ) : null}

      {/* Accesible pero no en la cara: al usuario no le dice nada, y a quien reporta el error le
          ahorra pedirle que abra la consola. */}
      {tecnico ? (
        <details className="mt-4 max-w-sm">
          <summary className="state-layer min-h-10 cursor-pointer rounded-md px-2 py-2.5 text-m3-label-md text-on-surface-variant">
            {textos.detalleTecnico}
          </summary>
          <p className="mt-1 text-m3-body-sm break-words text-on-surface-variant">{tecnico}</p>
        </details>
      ) : null}
    </output>
  )
}

export { EstadoError, REINTENTABLE, type EstadoErrorProps, type CausaError }
