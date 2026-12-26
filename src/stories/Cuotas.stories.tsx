import type { Story } from '@ladle/react'
import { AvisoSinResultado } from '@/components/AvisoSinResultado'
import { AvisoContradiccion } from '@/components/cuotas/AvisoContradiccion'
import { TablaAlternativas } from '@/components/cuotas/TablaAlternativas'
import { Veredicto } from '@/components/cuotas/Veredicto'
import { DATOS_INICIALES } from '@/guardado/iniciales'
import { evaluarCompra, type EntradaCompra } from '@/motor/cuotas'

const evaluar = (compra: Partial<EntradaCompra>) =>
  evaluarCompra(
    { contado: 885_000, cuotas: 12, importeCuota: 1_000_000 / 12, diasPrimera: 30, ...compra },
    DATOS_INICIALES.supuestos,
    ['cuenta', 'plazo_fijo']
  )

export default { title: 'Cuota o efectivo' }

export const ConvieneEnCuotas: Story = () => <Veredicto resultado={evaluar({})} />
export const ConvieneAlContado: Story = () => (
  <Veredicto resultado={evaluar({ contado: 700_000 })} />
)
export const DaIgual: Story = () => (
  <Veredicto
    resultado={evaluar({ contado: 1000, cuotas: 1, importeCuota: 1000, diasPrimera: 0 })}
  />
)
export const ContradiceALaInflacion: Story = () => (
  <AvisoContradiccion resultado={evaluar({ contado: 875_000 })} />
)
export const Alternativas: Story = () => (
  <TablaAlternativas alternativas={evaluar({}).alternativas} />
)
export const SinResultado: Story = () => <AvisoSinResultado />
