import { Percent } from 'lucide-react'
import { CardSeccion } from '@/components/card-seccion'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { NOMBRE_LUGAR } from '@/lib/alternativas'
import { formatearPesos, formatearPorcentaje } from '@/lib/numeros'
import type { ResultadoCompra, TasaImplicita } from '@/motor/cuotas'
import { tasa30ATea, tasa30ATna } from '@/motor/tasas'

function explicar(implicita: TasaImplicita): string {
  switch (implicita.estado) {
    case 'negativa':
      return 'La tasa es negativa: las cuotas suman menos que el contado.'
    case 'fuera_de_rango':
      return 'La financiación pasa el 1.000% de TEA.'
    case 'sin_tasa':
      return implicita.motivo === 'pago_unico'
        ? 'Es un solo pago hoy: no hay financiación.'
        : 'Lo que pagás hoy ya cubre el contado: no hay una tasa que calcular.'
    case 'hay':
      return implicita.tasa30 === 0
        ? 'Las cuotas suman lo mismo que el contado: no hay interés escondido.'
        : 'Es el interés que pagás de verdad, aunque la oferta diga «sin interés».'
  }
}

function Fila({ nombre, tasa }: { nombre: string; tasa: TasaImplicita }) {
  const celdas =
    'tasa30' in tasa
      ? [tasa.tasa30, tasa.tna, tasa.tea].map(formatearPorcentaje)
      : tasa.estado === 'fuera_de_rango'
        ? ['', '', 'Más de 1.000%']
        : ['Sin tasa', '', '']
  return (
    <TableRow>
      <TableCell className="px-2 whitespace-normal">{nombre}</TableCell>
      {celdas.map((c, i) => (
        <TableCell key={i} className="px-2 text-right tabular-nums">
          {c}
        </TableCell>
      ))}
    </TableRow>
  )
}

/** La tasa escondida en las cuotas, al lado de lo que rinde la plata y de la inflación. */
export function CardTasas({
  resultado,
  inflacion,
}: {
  resultado: ResultadoCompra
  inflacion: number
}) {
  const { implicita, mejor, descuentoMinimo, total } = resultado
  return (
    <CardSeccion
      titulo="La tasa de las cuotas"
      icono={<Percent />}
      descripcion={explicar(implicita)}
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-2">Tasa</TableHead>
            <TableHead className="px-2 text-right">30 días</TableHead>
            <TableHead className="px-2 text-right">TNA</TableHead>
            <TableHead className="px-2 text-right">TEA</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <Fila nombre="Las cuotas" tasa={implicita} />
          <Fila nombre={NOMBRE_LUGAR[mejor.lugar]} tasa={mejor.equivalente} />
          <Fila
            nombre="Inflación"
            tasa={{
              estado: 'hay',
              tasa30: inflacion,
              tna: tasa30ATna(inflacion),
              tea: tasa30ATea(inflacion),
            }}
          />
        </TableBody>
      </Table>
      <p className="text-m3-body-md text-on-surface tabular-nums">
        {descuentoMinimo > 0
          ? `Para que te convenga el contado, pedí más de ${formatearPorcentaje(descuentoMinimo)} de descuento sobre el total en cuotas (${formatearPesos(total)}): pagar menos de ${formatearPesos(mejor.necesaria)}.`
          : `El contado te conviene con cualquier descuento sobre el total en cuotas (${formatearPesos(total)}).`}
      </p>
    </CardSeccion>
  )
}
