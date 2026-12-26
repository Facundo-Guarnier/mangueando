import { PiggyBank, TriangleAlert } from 'lucide-react'
import { CardSeccion } from '@/components/card-seccion'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Chip } from '@/components/ui/chip'
import { useApp } from '@/estado/contexto'
import { NOMBRE_LUGAR } from '@/lib/alternativas'
import { ALTERNATIVAS_COMPRA, type AlternativaCompra, type ResultadoCompra } from '@/motor/cuotas'
import { TablaAlternativas } from './TablaAlternativas'

export function CardAlternativas({ resultado }: { resultado: ResultadoCompra }) {
  const { datos, cambiar } = useApp()
  const { activas } = datos.cuotas
  const alternar = (id: AlternativaCompra) =>
    cambiar((d) => {
      const { activas: antes } = d.cuotas
      const ahora = antes.includes(id) ? antes.filter((a) => a !== id) : [...antes, id]
      return { ...d, cuotas: { ...d.cuotas, activas: ahora } }
    })

  return (
    <CardSeccion
      titulo="Dónde dejarías la plata"
      icono={<PiggyBank />}
      descripcion="Cuánto tenés que apartar hoy en cada lugar para que alcance justo para todas las cuotas. Si es menos que el contado, convienen las cuotas."
      mensaje={
        activas.includes('prestamo') ? (
          <Alert role="note">
            <TriangleAlert />
            <AlertTitle>El préstamo puede no volver</AlertTitle>
            <AlertDescription>
              Es la única alternativa que depende de que otra persona te pague. Acá se calcula como
              si cobraras siempre en fecha.
            </AlertDescription>
          </Alert>
        ) : null
      }
    >
      <div role="group" aria-label="Alternativas que compiten" className="flex flex-wrap gap-2">
        {ALTERNATIVAS_COMPRA.map((id) => (
          <Chip
            key={id}
            variant="filter"
            selected={activas.includes(id)}
            onClick={() => alternar(id)}
          >
            {NOMBRE_LUGAR[id]}
          </Chip>
        ))}
      </div>
      <TablaAlternativas alternativas={resultado.alternativas} />
    </CardSeccion>
  )
}
