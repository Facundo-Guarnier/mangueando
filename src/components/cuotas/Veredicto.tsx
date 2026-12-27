import { Banknote, CreditCard, Equal } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { PLATA_EN } from '@/lib/alternativas'
import { formatearPesos } from '@/lib/numeros'
import type { ResultadoCompra } from '@/motor/cuotas'

const TEXTO = {
  cuotas: { titulo: 'Conviene en cuotas', verbo: 'Te quedan', icono: CreditCard },
  contado: { titulo: 'Conviene al contado', verbo: 'Ahorrás', icono: Banknote },
  igual: { titulo: 'Da igual', verbo: null, icono: Equal },
}

/** La respuesta. Queda a la vista mientras se cambian los datos. */
export function Veredicto({ resultado }: { resultado: ResultadoCompra }) {
  const { mejor } = resultado
  const { titulo, verbo, icono: Icono } = TEXTO[mejor.conviene]
  return (
    <Card
      variant="filled"
      role="status"
      className="sticky top-2 z-10 flex items-start gap-3 bg-primary-container p-4 text-on-primary-container"
    >
      <Icono aria-hidden="true" className="mt-0.5 size-6 shrink-0" />
      <div className="grid min-w-0 gap-1">
        <p className="text-m3-title-lg">
          {titulo}
          {verbo ? (
            <>
              : {verbo.toLowerCase()}{' '}
              <span className="whitespace-nowrap tabular-nums">
                {formatearPesos(mejor.diferencia)}
              </span>
            </>
          ) : null}
        </p>
        <p className="text-m3-body-md">
          {mejor.lugar === 'quieta'
            ? 'Comparado con guardar la plata sin invertirla e ir pagando las cuotas. En pesos de hoy.'
            : `Comparado con dejar la plata ${PLATA_EN[mejor.lugar]} e ir pagando las cuotas. En pesos de hoy.`}
        </p>
      </div>
    </Card>
  )
}
