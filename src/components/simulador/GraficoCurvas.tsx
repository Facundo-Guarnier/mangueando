import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import { COLOR_SERIE, NOMBRE_SERIE } from '@/lib/alternativas'
import { formatearDolares, formatearPesos } from '@/lib/numeros'
import type { SerieId } from '@/motor/simulador'
import type { PuntoCurva, Vista } from '@/motor/vistas'

interface Props {
  puntos: PuntoCurva[]
  visibles: readonly SerieId[]
  vista: Vista
  descripcion: string
}

/** Marcas cada 30 días o un múltiplo, que es cuando pasa algo. Con menos de 60 días las elige el gráfico. */
function elegirMarcas(dias: number): number[] | undefined {
  if (dias < 60) return undefined
  const paso = 30 * Math.ceil(dias / 30 / 6)
  return Array.from({ length: Math.floor(dias / paso) + 1 }, (_, i) => i * paso)
}

const corto = new Intl.NumberFormat('es-AR', { notation: 'compact', maximumFractionDigits: 1 })

function Globo({
  active,
  payload,
  label,
  formatear,
}: TooltipContentProps & { formatear: (n: number) => string }) {
  if (!active || !payload?.length) return null
  const filas = [...payload].sort((a, b) => Number(b.value) - Number(a.value))
  return (
    <div className="rounded-md bg-inverse-surface p-3 text-m3-body-sm text-inverse-on-surface shadow-m3-2">
      <p className="mb-1 text-m3-label-lg">Día {label}</p>
      <ul className="grid gap-0.5">
        {filas.map((f) => (
          <li key={String(f.dataKey)} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="w-3 shrink-0 border-t-2"
              style={{ borderColor: f.color }}
            />
            <span className="flex-1 pr-2">{NOMBRE_SERIE[f.dataKey as SerieId]}</span>
            <span className="tabular-nums">{formatear(Number(f.value))}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function GraficoCurvas({ puntos, visibles, vista, descripcion }: Props) {
  const formatear = vista === 'dolar' ? formatearDolares : formatearPesos
  const ejes = { fill: 'var(--color-on-surface-variant)', fontSize: 12 }
  return (
    <figure className="m-0 h-72 min-[600px]:h-96" aria-label={descripcion}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={puntos} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-outline-variant)" />
          <XAxis
            dataKey="dia"
            type="number"
            domain={[0, 'dataMax']}
            tick={ejes}
            tickLine={false}
            axisLine={{ stroke: 'var(--color-outline-variant)' }}
            tickFormatter={(d: number) => `Día ${d}`}
            ticks={elegirMarcas(puntos[puntos.length - 1].dia)}
            minTickGap={24}
          />
          <YAxis
            domain={['auto', 'auto']}
            width={52}
            tick={ejes}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) => corto.format(v)}
          />
          <ReferenceLine y={0} stroke="var(--color-outline)" ifOverflow="hidden" />
          <Tooltip
            cursor={{ stroke: 'var(--color-outline)' }}
            content={(p) => <Globo {...p} formatear={formatear} />}
            isAnimationActive={false}
          />
          {visibles.map((id) => (
            <Line
              key={id}
              dataKey={id}
              type="linear"
              stroke={COLOR_SERIE[id]}
              strokeWidth={2}
              strokeDasharray={id === 'inflacion' ? '6 4' : undefined}
              dot={false}
              activeDot={{ r: 4, stroke: 'var(--color-surface-container-high)', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </figure>
  )
}
