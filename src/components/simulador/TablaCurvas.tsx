import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { NOMBRE_SERIE } from '@/lib/alternativas'
import { formatearDolares, formatearPesos } from '@/lib/numeros'
import type { SerieId } from '@/motor/simulador'
import type { PuntoCurva, Vista } from '@/motor/vistas'

interface Props {
  puntos: PuntoCurva[]
  visibles: readonly SerieId[]
  vista: Vista
}

/** Lo mismo que el gráfico, en números. Se desplaza adentro de su lugar. */
export function TablaCurvas({ puntos, visibles, vista }: Props) {
  const formatear = vista === 'dolar' ? formatearDolares : formatearPesos
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Día</TableHead>
          {visibles.map((id) => (
            <TableHead key={id} className="text-right whitespace-nowrap">
              {NOMBRE_SERIE[id]}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {puntos.map((p) => (
          <TableRow key={p.dia}>
            <TableCell className="tabular-nums">{p.dia}</TableCell>
            {visibles.map((id) => (
              <TableCell key={id} className="text-right whitespace-nowrap tabular-nums">
                {formatear(p[id])}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
