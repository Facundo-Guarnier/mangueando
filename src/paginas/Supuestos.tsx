import { Bookmark, Info, Palette, SlidersHorizontal } from 'lucide-react'
import { CardSeccion } from '@/components/card-seccion'
import { useConfirmar } from '@/components/dialogo-confirmar'
import { ListaEscenarios } from '@/components/escenarios/ListaEscenarios'
import { PageShell } from '@/components/page-shell'
import { SelectorTema } from '@/components/selector-tema'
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
    <PageShell
      title="Supuestos"
      subtitle="Lo que comparten las dos herramientas."
      ancho="lectura"
      barraInferior
    >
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
        <CardSeccion titulo="Apariencia" icono={<Palette />} extra={<SelectorTema />}>
          <p className="text-m3-body-md text-on-surface-variant">
            Elegí el color de la app y el modo claro u oscuro.
          </p>
        </CardSeccion>
        <CardSeccion titulo="Acerca de" icono={<Info />}>
          <p className="text-m3-body-md text-on-surface-variant">
            Los resultados son estimaciones con los datos que cargás. No son una recomendación de
            inversión.
          </p>
          <p className="text-m3-body-sm text-on-surface-variant">
            Versión {__APP_VERSION__}.{' '}
            <a
              className="rounded-xs text-primary underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-hidden"
              href="https://github.com/Facundo-Guarnier/mangueando"
              target="_blank"
              rel="noreferrer"
            >
              Código en GitHub
            </a>
          </p>
        </CardSeccion>
      </div>
      {confirmacion}
    </PageShell>
  )
}
