import { useMemo } from 'react'
import { Calculator, SlidersHorizontal } from 'lucide-react'
import { AvisoSinResultado } from '@/components/AvisoSinResultado'
import { CardSeccion } from '@/components/card-seccion'
import { AvisoContradiccion } from '@/components/cuotas/AvisoContradiccion'
import { CardAlternativas } from '@/components/cuotas/CardAlternativas'
import { CardInflacion } from '@/components/cuotas/CardInflacion'
import { CardTasas } from '@/components/cuotas/CardTasas'
import { FormularioCompra } from '@/components/cuotas/FormularioCompra'
import { Veredicto } from '@/components/cuotas/Veredicto'
import { AccionesEscenario } from '@/components/escenarios/AccionesEscenario'
import { EstadoVacio } from '@/components/estado-vacio'
import { PageShell } from '@/components/page-shell'
import { ListaAlternativas } from '@/components/supuestos/ListaAlternativas'
import { Button } from '@/components/ui/button'
import { armarCompra } from '@/estado/cambios'
import { useApp } from '@/estado/contexto'
import { COMPRA_DE_EJEMPLO } from '@/guardado/iniciales'
import { calcularConAviso } from '@/lib/calcular-con-aviso'
import { ALTERNATIVAS_COMPRA, evaluarCompra } from '@/motor/cuotas'

export default function Cuotas() {
  const { datos, cambiar } = useApp()
  const { cuotas, supuestos } = datos
  const compra = useMemo(() => armarCompra(cuotas), [cuotas])
  const resultado = useMemo(
    () => compra && calcularConAviso(() => evaluarCompra(compra, supuestos, cuotas.activas)),
    [compra, supuestos, cuotas.activas]
  )

  return (
    <PageShell
      title="Cuota o efectivo"
      barraInferior
      actions={<AccionesEscenario herramienta="cuotas" sinDatos={!compra} />}
    >
      {/* `scroll-mt`: al llegar a un campo con el teclado, la respuesta pegada arriba no lo tapa. */}
      <div className="grid grid-cols-1 items-start gap-4 min-[1200px]:grid-cols-[22rem_minmax(0,1fr)] [&_input]:scroll-mt-44">
        {/* Hasta 1200 px va todo en una columna (`contents`), con la respuesta primero para que quede pegada arriba. */}
        <div className="contents min-[1200px]:grid min-[1200px]:gap-4">
          <div className={resultado ? 'max-[1199.98px]:order-2' : undefined}>
            <FormularioCompra />
          </div>
          <CardSeccion
            titulo="Tasas"
            icono={<SlidersHorizontal />}
            descripcion="Las cargás vos y valen también para el simulador."
            className="max-[1199.98px]:order-4"
          >
            <ListaAlternativas ids={ALTERNATIVAS_COMPRA} />
          </CardSeccion>
        </div>

        {compra === null ? (
          <CardSeccion titulo="Resultado" icono={<Calculator />} className="order-1">
            <EstadoVacio
              className="py-6"
              icono={Calculator}
              titulo="Cargá los dos precios"
              ayuda="Con el precio al contado y el de las cuotas te digo cuál conviene y por cuánto."
              accion={
                <Button
                  variant="tonal"
                  onClick={() =>
                    cambiar((d) => ({ ...d, cuotas: { ...d.cuotas, ...COMPRA_DE_EJEMPLO } }))
                  }
                >
                  Probar con un ejemplo
                </Button>
              }
            />
          </CardSeccion>
        ) : resultado ? (
          <div className="contents min-[1200px]:grid min-[1200px]:gap-4">
            <Veredicto resultado={resultado} />
            <div className="grid grid-cols-1 gap-4 max-[1199.98px]:order-3">
              {resultado.seContradicen ? <AvisoContradiccion resultado={resultado} /> : null}
              <CardAlternativas resultado={resultado} />
              <CardTasas resultado={resultado} inflacion={supuestos.inflacion} />
              <CardInflacion resultado={resultado} />
            </div>
          </div>
        ) : (
          <AvisoSinResultado />
        )}
      </div>
    </PageShell>
  )
}
