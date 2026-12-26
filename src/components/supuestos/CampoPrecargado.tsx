import { CampoNumero } from '@/components/campos/CampoNumero'
import { Button } from '@/components/ui/button'
import { cambiarSupuestos, usarDatoBcra } from '@/estado/cambios'
import { useApp } from '@/estado/contexto'
import type { SupuestoPrecargable } from '@/guardado/esquema'
import { formatearFecha, parsearFecha } from '@/lib/fechas'
import { formatearPorcentaje, formatearPrecio } from '@/lib/numeros'
import { LIMITES_SUPUESTOS } from '@/motor/supuestos'

const TEXTOS = {
  inflacion: {
    etiqueta: 'Inflación (% mensual)',
    tipo: 'porcentaje',
    fuente: 'Esperada a 12 meses según los analistas que consulta el BCRA',
  },
  dolarPrecio: { etiqueta: 'Dólar hoy ($)', tipo: 'pesos', fuente: 'Minorista del BCRA' },
} as const

const fechaCorta = (iso: string) => {
  const fecha = parsearFecha(iso)
  return fecha ? formatearFecha(fecha) : iso
}

/** Un valor que llega del BCRA y se puede editar. Dice siempre de dónde salió. */
export function CampoPrecargado({ campo }: { campo: SupuestoPrecargable }) {
  const { datos, cambiar, bcra } = useApp()
  const { etiqueta, tipo, fuente } = TEXTOS[campo]
  const origen = datos.origenes[campo]
  const dato = campo === 'inflacion' ? bcra.datos?.inflacionEsperada : bcra.datos?.dolar
  const formatear = campo === 'inflacion' ? formatearPorcentaje : formatearPrecio

  const apoyo =
    origen.tipo === 'bcra'
      ? `${fuente}, ${fechaCorta(origen.fecha)}.`
      : origen.tipo === 'manual'
        ? 'Lo escribiste vos.'
        : bcra.consultando
          ? 'Valor inicial. Consultando al BCRA…'
          : 'Valor inicial: todavía no hay un dato del BCRA.'

  return (
    <div className="grid content-start gap-1">
      <CampoNumero
        etiqueta={etiqueta}
        tipo={tipo}
        valor={datos.supuestos[campo]}
        limites={LIMITES_SUPUESTOS[campo]}
        onCambio={(v) => cambiar((d) => cambiarSupuestos(d, { [campo]: v }))}
        apoyo={apoyo}
      />
      {origen.tipo === 'manual' && dato && bcra.datos ? (
        <Button
          variant="text"
          size="sm"
          multilinea
          className="justify-self-start"
          onClick={() => {
            const b = bcra.datos
            if (b) cambiar((d) => usarDatoBcra(d, b, campo))
          }}
        >
          Usar dato del BCRA: {formatear(dato.valor)} ({fechaCorta(dato.fecha)})
        </Button>
      ) : null}
    </div>
  )
}
