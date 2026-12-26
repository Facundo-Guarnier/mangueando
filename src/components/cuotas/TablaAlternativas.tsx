import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { NOMBRE_LUGAR } from '@/lib/alternativas'
import { formatearPesos } from '@/lib/numeros'
import type { ResultadoAlternativa } from '@/motor/cuotas'

const CONVIENE = { cuotas: 'Cuotas', contado: 'Contado', igual: 'Da igual' }

function Conclusion({ a }: { a: ResultadoAlternativa }) {
  return (
    <>
      {CONVIENE[a.conviene]}
      {a.conviene === 'igual' ? null : (
        <span className="text-on-surface-variant"> por {formatearPesos(a.diferencia)}</span>
      )}
    </>
  )
}

/** Cuánto hay que apartar hoy en cada lugar. Tarjetas en el teléfono, tabla desde 600 px. */
export function TablaAlternativas({ alternativas }: { alternativas: ResultadoAlternativa[] }) {
  const mejor = alternativas[0].lugar
  return (
    <>
      <ul className="grid gap-2 min-[600px]:hidden">
        {alternativas.map((a) => (
          <li
            key={a.lugar}
            className="grid gap-1 rounded-md bg-surface-container-highest p-3 text-m3-body-md tabular-nums"
          >
            <div className="flex items-center justify-between gap-2 text-m3-title-sm">
              {NOMBRE_LUGAR[a.lugar]}
              {a.lugar === mejor ? <Badge>La mejor</Badge> : null}
            </div>
            <p>
              <span className="text-on-surface-variant">Apartás hoy </span>
              {formatearPesos(a.necesaria)}
            </p>
            <p>
              <Conclusion a={a} />
            </p>
          </li>
        ))}
      </ul>
      <div className="hidden min-[600px]:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Dónde queda la plata</TableHead>
              <TableHead className="text-right">Apartás hoy</TableHead>
              <TableHead>Conviene</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {alternativas.map((a) => (
              <TableRow key={a.lugar}>
                <TableCell>
                  <span className="inline-flex flex-wrap items-center gap-2">
                    {NOMBRE_LUGAR[a.lugar]}
                    {a.lugar === mejor ? <Badge>La mejor</Badge> : null}
                  </span>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatearPesos(a.necesaria)}
                </TableCell>
                <TableCell className="tabular-nums">
                  <Conclusion a={a} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  )
}
