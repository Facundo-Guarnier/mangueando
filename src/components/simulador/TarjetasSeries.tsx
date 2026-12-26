import { alternarSerie } from '@/estado/cambios'
import type { EntradaSimulador, SerieId } from '@/motor/simulador'
import { SERIES } from '@/motor/simulador'
import type { Supuestos } from '@/motor/supuestos'
import { elegirMayor, resumirFinales, type SimulacionVista } from '@/motor/vistas'
import { conSigno, formatearDolares, formatearPesos, formatearPorcentaje } from '@/lib/numeros'
import { TarjetaSerie } from './TarjetaSerie'
import { useSimulador } from './useSimulador'

const SISTEMA = { frances: 'Francés', aleman: 'Alemán', americano: 'Americano' }

function anotar(id: SerieId, e: EntradaSimulador, s: Supuestos): string {
  switch (id) {
    case 'cuenta':
      return 'Interés todos los días'
    case 'plazo_fijo':
      return e.plazoFijoAcumula ? 'Reinvierte el interés' : 'Aparta el interés'
    case 'uva':
      return `Se renueva cada ${s.uvaPlazo} días`
    case 'dolar':
      return `Sube ${formatearPorcentaje(s.dolarVariacion)} por mes`
    case 'prestamo_reinvertido':
      return `${SISTEMA[e.sistema]}, cuotas ${e.destino === 'cuenta' ? 'a la cuenta' : 'a plazo fijo'}`
    case 'prestamo_quieto':
      return `${SISTEMA[e.sistema]}, cuotas sin invertir`
    case 'inflacion':
      return 'Lo que hace falta para no perder'
  }
}

export function TarjetasSeries({ simulacion }: { simulacion: SimulacionVista }) {
  const { entrada, supuestos, vista, medida, ocultas, cambiarSimulador } = useSimulador()
  const finales = resumirFinales(simulacion)
  const visibles = SERIES.filter((id) => !ocultas.includes(id))
  const mayor = elegirMayor(finales, visibles, vista)
  const plata = vista === 'dolar' ? formatearDolares : formatearPesos

  return (
    <div className="grid grid-cols-2 gap-2 min-[600px]:grid-cols-3 min-[1200px]:grid-cols-4">
      {SERIES.map((id) => {
        const final = finales.find((f) => f.id === id)
        const curva = simulacion.series[id]
        const valor = final?.valor ?? curva[curva.length - 1]
        const relativa = final ? formatearPorcentaje(final.gananciaRelativa) : ''
        // El signo sale de lo que se muestra: una pérdida de una milésima se lee «0%», y no va en rojo.
        const signo = !final || relativa === '0%' ? 0 : final.ganancia > 0 ? 1 : -1
        const porcentaje = conSigno(relativa, signo)
        const enPlata = final ? conSigno(plata(final.ganancia), signo) : ''
        return (
          <TarjetaSerie
            key={id}
            id={id}
            valor={plata(valor)}
            ganancia={
              final && {
                signo,
                texto: `${medida === 'ganancia' ? 'Ganancia ' : ''}${enPlata} (${porcentaje})`,
              }
            }
            nota={anotar(id, entrada, supuestos)}
            esMayor={id === mayor}
            visible={!ocultas.includes(id)}
            onAlternar={() => cambiarSimulador((s) => alternarSerie(s, id))}
          />
        )
      })}
    </div>
  )
}
