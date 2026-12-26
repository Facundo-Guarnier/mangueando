import { useMemo } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { AvisoSinResultado } from '@/components/AvisoSinResultado'
import { CardSeccion } from '@/components/card-seccion'
import { AccionesEscenario } from '@/components/escenarios/AccionesEscenario'
import { PageShell } from '@/components/page-shell'
import { CardCronograma } from '@/components/simulador/CardCronograma'
import { CardResultado } from '@/components/simulador/CardResultado'
import { CardTasaMinima } from '@/components/simulador/CardTasaMinima'
import { ComoSeCalcula } from '@/components/simulador/ComoSeCalcula'
import { DetalleDolar } from '@/components/simulador/DetalleDolar'
import { FormularioInicial } from '@/components/simulador/FormularioInicial'
import { OpcionesPlazoFijo } from '@/components/simulador/OpcionesPlazoFijo'
import { OpcionesPrestamo } from '@/components/simulador/OpcionesPrestamo'
import { ListaAlternativas } from '@/components/supuestos/ListaAlternativas'
import { useApp } from '@/estado/contexto'
import { calcularConAviso } from '@/lib/calcular-con-aviso'
import { ALTERNATIVAS_COMPRA } from '@/motor/cuotas'
import { simular } from '@/motor/simulador'

export default function Simulador() {
  const { datos } = useApp()
  const { supuestos } = datos
  const { entrada } = datos.simulador
  const simulacion = useMemo(
    () => calcularConAviso(() => simular(entrada, supuestos)),
    [entrada, supuestos]
  )

  return (
    <PageShell
      title="Simulador"
      subtitle="Cuánto tendrías si ponés la plata en cada alternativa."
      barraInferior
      actions={<AccionesEscenario herramienta="simulador" />}
    >
      <div className="grid grid-cols-1 items-start gap-4 min-[1200px]:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="contents min-[1200px]:grid min-[1200px]:grid-cols-1 min-[1200px]:gap-4">
          <FormularioInicial />
          <CardSeccion
            titulo="Alternativas"
            icono={<SlidersHorizontal />}
            descripcion="Las tasas valen también para «Cuotas»."
            className="max-[1199.98px]:order-1"
          >
            <ListaAlternativas
              ids={ALTERNATIVAS_COMPRA}
              extra={{
                plazo_fijo: <OpcionesPlazoFijo />,
                dolar: <DetalleDolar />,
                prestamo: <OpcionesPrestamo />,
              }}
            />
          </CardSeccion>
        </div>
        {simulacion ? (
          <div className="contents min-[1200px]:grid min-[1200px]:grid-cols-1 min-[1200px]:gap-4">
            <CardResultado simulacion={simulacion} />
            <div className="grid grid-cols-1 gap-4 max-[1199.98px]:order-2">
              <CardCronograma simulacion={simulacion} />
              <CardTasaMinima simulacion={simulacion} />
              <ComoSeCalcula />
            </div>
          </div>
        ) : (
          <AvisoSinResultado />
        )}
      </div>
    </PageShell>
  )
}
