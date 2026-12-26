import { CloudOff, Landmark } from 'lucide-react'
import { CampoNumero } from '@/components/campos/CampoNumero'
import { CardSeccion } from '@/components/card-seccion'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cambiarSupuestos } from '@/estado/cambios'
import { useApp } from '@/estado/contexto'
import { formatearFecha, parsearFecha } from '@/lib/fechas'
import { causaDeError } from '@/lib/causa-de-error'
import { formatearPorcentaje, formatearPrecio } from '@/lib/numeros'
import type { DatoBcra } from '@/datos/bcra'
import { LIMITES_SUPUESTOS } from '@/motor/supuestos'
import { CampoPrecargado } from './CampoPrecargado'

function Dato({ nombre, valor, dato }: { nombre: string; valor: string; dato: DatoBcra }) {
  const fecha = parsearFecha(dato.fecha)
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-on-surface-variant">{nombre}</dt>
      <dd className="text-right text-on-surface tabular-nums">
        {valor}
        <span className="block text-m3-body-sm text-on-surface-variant">
          {fecha ? formatearFecha(fecha) : dato.fecha}
        </span>
      </dd>
    </div>
  )
}

export function CardInflacionYDolar() {
  const { datos, cambiar, bcra } = useApp()
  const { datos: b, consultando, error, reintentar } = bcra
  return (
    <CardSeccion
      titulo="Inflación y dólar"
      icono={<Landmark />}
      descripcion="Se traen del Banco Central. Lo que escribas a mano no se pisa."
      mensaje={
        error && !consultando ? (
          <Alert role="status">
            <CloudOff />
            <AlertTitle>
              {causaDeError(error) === 'sin-conexion'
                ? 'No se pudo llegar al Banco Central'
                : 'El Banco Central no respondió bien'}
            </AlertTitle>
            <AlertDescription>
              {b ? 'Se siguen usando los últimos datos.' : 'Se usan los valores iniciales.'}
            </AlertDescription>
          </Alert>
        ) : null
      }
      acciones={
        <Button variant="tonal" disabled={consultando} onClick={reintentar}>
          {consultando ? 'Consultando…' : error ? 'Reintentar' : 'Actualizar datos'}
        </Button>
      }
    >
      <CampoPrecargado campo="inflacion" />
      <CampoPrecargado campo="dolarPrecio" />
      <CampoNumero
        etiqueta="Cuánto sube el dólar (% mensual)"
        tipo="porcentaje"
        valor={datos.supuestos.dolarVariacion}
        limites={LIMITES_SUPUESTOS.dolarVariacion}
        onCambio={(dolarVariacion) => cambiar((d) => cambiarSupuestos(d, { dolarVariacion }))}
        apoyo="Es tu pronóstico."
      />
      {b ? (
        <dl className="grid gap-2 rounded-md bg-surface-container-highest p-3 text-m3-body-md">
          <Dato
            nombre="Inflación del último mes"
            valor={formatearPorcentaje(b.inflacionMensual.valor)}
            dato={b.inflacionMensual}
          />
          <Dato
            nombre="Esperada a 12 meses, por mes"
            valor={formatearPorcentaje(b.inflacionEsperada.valor)}
            dato={b.inflacionEsperada}
          />
          <Dato nombre="Dólar minorista" valor={formatearPrecio(b.dolar.valor)} dato={b.dolar} />
        </dl>
      ) : consultando ? (
        <Skeleton className="h-32 w-full rounded-md" />
      ) : null}
    </CardSeccion>
  )
}
