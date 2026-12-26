import { useMemo } from 'react'
import { Target } from 'lucide-react'
import { CardSeccion } from '@/components/card-seccion'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cambiarSupuestos } from '@/estado/cambios'
import { useApp } from '@/estado/contexto'
import { formatearPorcentaje } from '@/lib/numeros'
import type { SerieId, Simulacion } from '@/motor/simulador'
import { buscarTasaMinima, redondearTasaMinima, type TasaMinima } from '@/motor/tasa-minima'
import { DIAS_MES, tasa30ATna, tnaATasa30 } from '@/motor/tasas'

const OBJETIVOS: { id: SerieId; texto: string }[] = [
  { id: 'inflacion', texto: 'No perder contra la inflación' },
  { id: 'cuenta', texto: 'Igualar la cuenta remunerada' },
  { id: 'plazo_fijo', texto: 'Igualar el plazo fijo' },
  { id: 'uva', texto: 'Igualar el plazo fijo UVA' },
  { id: 'dolar', texto: 'Igualar el dólar' },
]
const SIN_TASA = {
  cualquiera: 'Con cualquier tasa',
  fuera_de_rango: 'Más de 20.000% TNA',
  ninguna: 'Ninguna tasa alcanza',
}

/** Desde qué tasa el préstamo iguala a cada alternativa aunque las cuotas cobradas queden quietas. */
export function CardTasaMinima({ simulacion }: { simulacion: Simulacion }) {
  const { datos, cambiar } = useApp()
  const { simulador, supuestos, tasasComo } = datos
  const { entrada } = simulador
  const mensual = tasasComo === 'mensual'

  const minimas = useMemo(
    () =>
      OBJETIVOS.map((o) => ({
        ...o,
        minima: buscarTasaMinima(
          entrada,
          supuestos.inflacion,
          simulacion.series[o.id][simulacion.dias]
        ),
      })),
    [entrada, supuestos.inflacion, simulacion]
  )

  /** Se redondea en la forma en que se escribe: así lo que queda en el campo es lo que dice acá. */
  const preparar = (m: Extract<TasaMinima, { estado: 'hay' }>) => {
    const mostrada = redondearTasaMinima(mensual ? tnaATasa30(m.tna) : m.tna)
    return {
      texto: `${formatearPorcentaje(mostrada)} ${mensual ? 'mensual' : 'TNA'}`,
      tna: mensual ? tasa30ATna(mostrada) : mostrada,
    }
  }

  return (
    <CardSeccion
      titulo="Tasa mínima si no reinvertís"
      icono={<Target />}
      descripcion={
        entrada.dias < DIAS_MES
          ? 'Con menos de 30 días no hay cuotas: la tasa no cambia nada.'
          : `Cuánto tenés que cobrar para llegar al día ${entrada.dias} con lo mismo que cada alternativa, dejando quietas las cuotas.`
      }
    >
      {entrada.dias < DIAS_MES ? null : (
        <ul className="grid gap-2">
          {minimas.map(({ id, texto, minima }) => {
            const lista = minima.estado === 'hay' ? preparar(minima) : null
            const alcanza =
              minima.estado === 'cualquiera' ||
              (minima.estado === 'hay' && supuestos.prestamoTna >= minima.tna - 1e-9)
            return (
              <li
                key={id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-surface-container-highest p-3"
              >
                <div className="min-w-28 flex-1">
                  <p className="text-m3-body-md text-on-surface">{texto}</p>
                  <p className="text-m3-title-sm text-on-surface tabular-nums">
                    {minima.estado === 'hay' ? lista?.texto : SIN_TASA[minima.estado]}
                  </p>
                </div>
                <Badge variant={alcanza ? 'exito' : 'outline'}>
                  {alcanza ? 'Alcanza' : 'No alcanza'}
                </Badge>
                {lista ? (
                  <Button
                    variant="text"
                    size="sm"
                    aria-label={`Usar ${lista.texto} en el préstamo`}
                    onClick={() => cambiar((d) => cambiarSupuestos(d, { prestamoTna: lista.tna }))}
                  >
                    Usar
                  </Button>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </CardSeccion>
  )
}
