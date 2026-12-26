import { conSigno, formatearDolares, formatearPorcentaje, formatearPrecio } from '@/lib/numeros'
import { resumirDolar } from '@/motor/vistas'
import { useSimulador } from './useSimulador'

/** Qué pasa con el dólar en esta simulación. */
export function DetalleDolar() {
  const { entrada, supuestos } = useSimulador()
  const r = resumirDolar(entrada.capital, entrada.dias, supuestos)
  const variacion = (n: number) => conSigno(formatearPorcentaje(n), n)
  const filas = [
    ['Comprás hoy', formatearDolares(r.comprados)],
    [`Precio el día ${entrada.dias}`, formatearPrecio(r.precioFinal)],
    ['Variación', variacion(r.variacion)],
    ['Contra la inflación en pesos', variacion(r.resultadoReal)],
    ['Empata con la inflación a', formatearPrecio(r.precioDeEmpate)],
    ['Poder de compra de cada dólar', variacion(r.poderDeCompra)],
  ]
  return (
    <dl className="grid gap-1 rounded-md bg-surface-container-highest p-3 text-m3-body-md">
      {filas.map(([nombre, valor]) => (
        <div key={nombre} className="flex justify-between gap-3">
          <dt className="text-on-surface-variant">{nombre}</dt>
          <dd className="text-right text-on-surface tabular-nums">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}
