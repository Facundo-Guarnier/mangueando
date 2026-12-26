import { Bookmark, Info, SlidersHorizontal } from 'lucide-react'
import { CardSeccion } from '@/components/card-seccion'
import { useConfirmar } from '@/components/dialogo-confirmar'
import { ListaEscenarios } from '@/components/escenarios/ListaEscenarios'
import { PageShell } from '@/components/page-shell'
import { CardInflacionYDolar } from '@/components/supuestos/CardInflacionYDolar'
import { ListaAlternativas } from '@/components/supuestos/ListaAlternativas'
import { Button } from '@/components/ui/button'
import { aplicarBcra } from '@/estado/cambios'
import { useApp } from '@/estado/contexto'
import { DATOS_INICIALES } from '@/guardado/iniciales'
import { ALTERNATIVAS_COMPRA } from '@/motor/cuotas'

export default function Supuestos() {
  const { cambiar, bcra } = useApp()
  const [confirmacion, confirmar] = useConfirmar()

  async function restablecer() {
    const si = await confirmar({
      titulo: '¿Volver a los valores iniciales?',
      descripcion:
        'Se pierden las tasas, la compra y la simulación cargadas. Los escenarios quedan.',
      accion: 'Restablecer',
      destructivo: true,
    })
    if (!si) return
    cambiar((d) => {
      const limpio = { ...DATOS_INICIALES, escenarios: d.escenarios }
      return bcra.datos ? aplicarBcra(limpio, bcra.datos) : limpio
    })
  }

  return (
    <PageShell title="Supuestos" subtitle="Lo que comparten las dos herramientas." ancho="lectura">
      <div className="grid grid-cols-1 gap-4">
        <CardInflacionYDolar />
        <CardSeccion
          titulo="Tasas"
          icono={<SlidersHorizontal />}
          descripcion="Las cargás vos: mirá lo que paga tu banco o tu billetera."
          acciones={
            <Button variant="text" className="text-error" onClick={() => void restablecer()}>
              Volver a los valores iniciales
            </Button>
          }
        >
          <ListaAlternativas ids={ALTERNATIVAS_COMPRA} />
        </CardSeccion>
        <CardSeccion
          titulo="Escenarios guardados"
          icono={<Bookmark />}
          descripcion="Quedan en este dispositivo. Para pasarlos a otro, exportalos e importalos allá."
        >
          <ListaEscenarios />
        </CardSeccion>
        <CardSeccion titulo="Acerca de" icono={<Info />}>
          <p className="text-m3-body-md text-on-surface-variant">
            Los resultados son estimaciones con los datos que cargás. No son una recomendación de
            inversión.
          </p>
        </CardSeccion>
      </div>
      {confirmacion}
    </PageShell>
  )
}
