import { Scale } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { formatearPesos } from '@/lib/numeros'
import type { ResultadoCompra } from '@/motor/cuotas'

/** Las dos lecturas dan distinto: se dice cuál manda y por qué. */
export function AvisoContradiccion({ resultado }: { resultado: ResultadoCompra }) {
  const { contraInflacion } = resultado
  const cuotas = contraInflacion.conviene === 'cuotas'
  return (
    <Alert role="note">
      <Scale />
      <AlertTitle>
        Contra la inflación da al revés: {cuotas ? 'cuotas' : 'contado'}, por{' '}
        {formatearPesos(contraInflacion.diferencia)}
      </AlertTitle>
      <AlertDescription>
        {cuotas
          ? 'Las cuotas se licúan más rápido que el recargo, pero ninguna alternativa activa rinde lo suficiente para cobrar esa diferencia. '
          : 'El recargo le gana a la inflación, pero lo que rinde la plata mientras tanto lo compensa. '}
        La respuesta de arriba es la opción con la que te queda más plata.
      </AlertDescription>
    </Alert>
  )
}
