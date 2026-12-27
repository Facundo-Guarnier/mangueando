import { TrendingUp } from 'lucide-react'
import { CardSeccion } from '@/components/card-seccion'
import { CampoPrecargado } from '@/components/supuestos/CampoPrecargado'
import { Slider } from '@/components/ui/slider'
import { cambiarSupuestos } from '@/estado/cambios'
import { useApp } from '@/estado/contexto'
import { formatearPesos, formatearPorcentaje } from '@/lib/numeros'
import type { ResultadoCompra } from '@/motor/cuotas'

const CONVIENE = { cuotas: 'convienen las cuotas', contado: 'conviene el contado' }

/** El extremo del control: 10%, o el múltiplo de 5 que deje adentro el equilibrio y el valor actual. */
function calcularExtremo(...tasas: number[]): number {
  return Math.min(100, Math.max(10, Math.ceil((Math.max(...tasas) * 100 * 1.1) / 5) * 5))
}

/** La segunda lectura: qué pasa contra la inflación, y desde qué inflación se da vuelta. */
export function CardInflacion({ resultado }: { resultado: ResultadoCompra }) {
  const { datos, cambiar } = useApp()
  const { inflacion } = datos.supuestos
  const { contraInflacion, inflacionDeEquilibrio: equilibrio } = resultado
  const extremo = calcularExtremo(inflacion, equilibrio ?? 0)
  const posicion = equilibrio === null ? null : (equilibrio * 100) / extremo
  const visible = posicion !== null && posicion >= 0 && posicion <= 1

  return (
    <CardSeccion
      titulo="Contra la inflación"
      icono={<TrendingUp />}
      descripcion="Si las cuotas se licúan más rápido que el recargo que pagás. No cambia la respuesta de arriba: la inflación no es plata que puedas cobrar."
    >
      <p className="text-m3-title-md text-on-surface tabular-nums" role="status">
        Con {formatearPorcentaje(inflacion)} por mes,{' '}
        {contraInflacion.conviene === 'igual'
          ? 'da igual.'
          : `${CONVIENE[contraInflacion.conviene]} por ${formatearPesos(contraInflacion.diferencia)}.`}
      </p>
      <div>
        <div className="relative py-2">
          <Slider
            aria-label="Inflación mensual"
            min={0}
            max={extremo}
            step={0.1}
            value={[Math.min(extremo, Math.max(0, inflacion * 100))]}
            onValueChange={([v]) =>
              cambiar((d) => cambiarSupuestos(d, { inflacion: Math.round(v * 10) / 1000 }))
            }
          />
          {visible ? (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-on-surface"
              // El control mide 20 px y no se sale del riel: su centro va de 10 px a (ancho − 10 px).
              style={{ left: `calc(10px + (100% - 20px) * ${posicion})` }}
            />
          ) : null}
        </div>
        <p className="mt-1 text-m3-body-sm text-on-surface-variant tabular-nums">
          {equilibrio === null
            ? 'No hay un punto de equilibrio para esta compra.'
            : equilibrio < 0
              ? 'Las cuotas suman menos que el contado: le ganan a cualquier inflación.'
              : `La marca es el equilibrio: desde ${formatearPorcentaje(equilibrio)} por mes convienen las cuotas, y por debajo el contado.`}
        </p>
      </div>
      <CampoPrecargado campo="inflacion" />
    </CardSeccion>
  )
}
