import { useMemo } from 'react'
import { CalendarClock, ChartLine, EyeOff } from 'lucide-react'
import { CardSeccion } from '@/components/card-seccion'
import { Opciones } from '@/components/campos/Opciones'
import { EstadoVacio } from '@/components/estado-vacio'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { LA_SERIE } from '@/lib/alternativas'
import { formatearDolares, formatearPesos } from '@/lib/numeros'
import { SERIES, type Simulacion } from '@/motor/simulador'
import {
  armarCurvas,
  buscarPlazosCortados,
  elegirMayor,
  resumirFinales,
  verSimulacion,
} from '@/motor/vistas'
import { GraficoCurvas } from './GraficoCurvas'
import { TablaCurvas } from './TablaCurvas'
import { TarjetasSeries } from './TarjetasSeries'
import { useSimulador } from './useSimulador'

const VISTA = {
  nominal: 'en pesos nominales',
  real: 'en pesos de hoy',
  dolar: 'en dólares de hoy',
}

export function CardResultado({ simulacion }: { simulacion: Simulacion }) {
  const { entrada, supuestos, vista, medida, ocultas, cambiarSimulador } = useSimulador()
  const enVista = useMemo(
    () => verSimulacion(simulacion, supuestos, vista),
    [simulacion, supuestos, vista]
  )
  const puntos = useMemo(() => armarCurvas(enVista, medida), [enVista, medida])
  const visibles = SERIES.filter((id) => !ocultas.includes(id))
  const cortados = buscarPlazosCortados(entrada, supuestos)

  const finales = resumirFinales(enVista)
  const mayor = finales.find((f) => f.id === elegirMayor(finales, visibles, vista))
  const plata = vista === 'dolar' ? formatearDolares : formatearPesos
  const dependeDeCobrar = mayor?.id.startsWith('prestamo') && !simulacion.hayImpago
  const resumen = mayor
    ? `A ${entrada.dias} días, lo que termina más arriba es ${LA_SERIE[mayor.id]}: ${plata(mayor.valor)} ${VISTA[vista]}${dependeDeCobrar ? ', si te pagan todo en fecha' : ''}.`
    : `Cuánto tenés a ${entrada.dias} días, ${VISTA[vista]}.`

  return (
    <CardSeccion titulo="Resultado" icono={<ChartLine />}>
      <p role="status" className="text-m3-title-md text-on-surface tabular-nums">
        {resumen}
      </p>
      <div className="grid gap-3 min-[600px]:grid-cols-2">
        <Opciones
          etiqueta="Moneda"
          sinEtiqueta
          valor={vista}
          opciones={[
            { valor: 'nominal', texto: 'Nominal' },
            { valor: 'real', texto: '$ de hoy' },
            { valor: 'dolar', texto: 'US$ de hoy' },
          ]}
          onCambio={(v) => cambiarSimulador((s) => ({ ...s, vista: v }))}
        />
        <Opciones
          etiqueta="Qué muestra el gráfico"
          sinEtiqueta
          valor={medida}
          opciones={[
            { valor: 'capital', texto: 'Capital' },
            { valor: 'ganancia', texto: 'Ganancia' },
          ]}
          onCambio={(v) => cambiarSimulador((s) => ({ ...s, medida: v }))}
        />
      </div>
      <TarjetasSeries simulacion={enVista} />
      {cortados.length > 0 ? (
        <Alert role="note">
          <CalendarClock />
          <AlertTitle>La duración corta un plazo</AlertTitle>
          <AlertDescription>
            {cortados
              .map(
                (c) =>
                  `A ${c.id === 'uva' ? 'un plazo fijo UVA' : 'un plazo fijo'} le faltan ${c.faltan} días para vencer.`
              )
              .join(' ')}{' '}
            El valor que ves incluye interés que todavía no podrías cobrar.
          </AlertDescription>
        </Alert>
      ) : null}
      {visibles.length === 0 ? (
        <EstadoVacio
          className="py-10"
          icono={EyeOff}
          titulo="Todas las curvas están ocultas"
          ayuda="Tocá una tarjeta para mostrar la suya."
          accion={
            <Button
              variant="tonal"
              onClick={() => cambiarSimulador((s) => ({ ...s, ocultas: [] }))}
            >
              Mostrar todas
            </Button>
          }
        />
      ) : (
        <>
          <GraficoCurvas
            puntos={puntos}
            visibles={visibles}
            vista={vista}
            descripcion={`${medida === 'ganancia' ? 'Ganancia' : 'Capital'} por día, ${VISTA[vista]}. Los números están en la tabla de abajo.`}
          />
          <Accordion type="single" collapsible>
            <AccordionItem value="tabla" className="border-b-0">
              <AccordionTrigger className="px-2">Ver los números en una tabla</AccordionTrigger>
              <AccordionContent>
                <TablaCurvas
                  puntos={armarCurvas(enVista, medida, 12)}
                  visibles={visibles}
                  vista={vista}
                />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </>
      )}
    </CardSeccion>
  )
}
