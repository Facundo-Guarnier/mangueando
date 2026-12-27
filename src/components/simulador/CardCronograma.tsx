import { CalendarDays } from 'lucide-react'
import { CardSeccion } from '@/components/card-seccion'
import { EstadoVacio } from '@/components/estado-vacio'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatearPesos } from '@/lib/numeros'
import type { Simulacion } from '@/motor/simulador'
import { totalizarPrestamo } from '@/motor/vistas'
import { useSimulador } from './useSimulador'

const ESTADO = {
  pagada: null,
  solo_interes: { texto: 'Solo interés', variante: 'advertencia' },
  impaga: { texto: 'Impaga', variante: 'error' },
} as const

export function CardCronograma({ simulacion }: { simulacion: Simulacion }) {
  const { entrada } = useSimulador()
  const { cobros, hayImpago, adeudado } = simulacion
  const totales = totalizarPrestamo(simulacion, entrada)
  const numero = 'text-right whitespace-nowrap tabular-nums'

  return (
    <CardSeccion
      titulo="Cronograma del préstamo"
      icono={<CalendarDays />}
      descripcion={
        cobros.length === 0
          ? undefined
          : `Cobrarías ${formatearPesos(totales.interes)} de interés y ${formatearPesos(totales.capital)} de capital.${
              hayImpago
                ? ` Quedan ${formatearPesos(adeudado)} sin devolver, y perderías ${formatearPesos(totales.perdida)}.`
                : ''
            }`
      }
    >
      {cobros.length === 0 ? (
        <EstadoVacio
          className="py-6"
          icono={CalendarDays}
          titulo="No hay ninguna cuota"
          ayuda="La primera vence a los 30 días: poné una duración más larga."
        />
      ) : (
        // El tope de alto evita que 121 cuotas empujen todo lo de abajo.
        <div className="max-h-96 overflow-auto" tabIndex={0} role="group" aria-label="Cuotas">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cuota</TableHead>
                <TableHead className="text-right">Día</TableHead>
                {hayImpago ? <TableHead className="text-right">Pactada</TableHead> : null}
                <TableHead className="text-right">Interés</TableHead>
                <TableHead className="text-right">Capital</TableHead>
                <TableHead className="text-right">Cobrás</TableHead>
                <TableHead className="text-right">Saldo</TableHead>
                {hayImpago ? <TableHead>Estado</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {cobros.map((c) => {
                const estado = ESTADO[c.estado]
                return (
                  <TableRow key={c.numero}>
                    <TableCell className="tabular-nums">{c.numero}</TableCell>
                    <TableCell className={numero}>{c.dia}</TableCell>
                    {hayImpago ? (
                      <TableCell className={numero}>{formatearPesos(c.pactada)}</TableCell>
                    ) : null}
                    <TableCell className={numero}>{formatearPesos(c.interes)}</TableCell>
                    <TableCell className={numero}>{formatearPesos(c.capital)}</TableCell>
                    <TableCell className={numero}>{formatearPesos(c.cobrado)}</TableCell>
                    <TableCell className={numero}>{formatearPesos(c.saldo)}</TableCell>
                    {hayImpago ? (
                      <TableCell>
                        {estado ? (
                          <Badge variant={estado.variante} className="whitespace-nowrap">
                            {estado.texto}
                          </Badge>
                        ) : null}
                      </TableCell>
                    ) : null}
                  </TableRow>
                )
              })}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell>Total</TableCell>
                <TableCell />
                {hayImpago ? (
                  <TableCell className={numero}>{formatearPesos(totales.pactado)}</TableCell>
                ) : null}
                <TableCell className={numero}>{formatearPesos(totales.interes)}</TableCell>
                <TableCell className={numero}>{formatearPesos(totales.capital)}</TableCell>
                <TableCell className={numero}>{formatearPesos(totales.cobrado)}</TableCell>
                <TableCell className={numero}>{formatearPesos(adeudado)}</TableCell>
                {hayImpago ? <TableCell /> : null}
              </TableRow>
            </TableFooter>
          </Table>
        </div>
      )}
    </CardSeccion>
  )
}
