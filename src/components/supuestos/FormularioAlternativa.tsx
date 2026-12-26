import { CampoNumero } from '@/components/campos/CampoNumero'
import { CampoTasa } from '@/components/campos/CampoTasa'
import { Opciones } from '@/components/campos/Opciones'
import { cambiarSupuestos } from '@/estado/cambios'
import { useApp } from '@/estado/contexto'
import { formatearPorcentaje } from '@/lib/numeros'
import type { AlternativaCompra } from '@/motor/cuotas'
import { LIMITES_SUPUESTOS, PLAZOS_UVA, type Supuestos } from '@/motor/supuestos'
import { tasa30ATea, tnaATasa30, tnaDiariaATasa30, tnaDiariaATea } from '@/motor/tasas'
import { rendimientoUvaPorPlazo } from '@/motor/vistas'
import { CampoPrecargado } from './CampoPrecargado'

const rinde = (tasa30: number, tea: number) =>
  `Rinde ${formatearPorcentaje(tasa30)} cada 30 días. TEA ${formatearPorcentaje(tea)}.`

/** Los datos de una alternativa. Valen para las dos herramientas. */
export function FormularioAlternativa({ id }: { id: AlternativaCompra }) {
  const { datos, cambiar } = useApp()
  const s = datos.supuestos
  const poner = (cambios: Partial<Supuestos>) => cambiar((d) => cambiarSupuestos(d, cambios))
  const como = datos.tasasComo

  switch (id) {
    case 'cuenta':
      return (
        <>
          <CampoTasa
            etiqueta="Tasa"
            tna={s.cuentaTna}
            limites={LIMITES_SUPUESTOS.cuentaTna}
            como={como}
            onCambio={(cuentaTna) => poner({ cuentaTna })}
            apoyo={`Interés todos los días. ${rinde(tnaDiariaATasa30(s.cuentaTna), tnaDiariaATea(s.cuentaTna))}`}
          />
          <CampoNumero
            etiqueta="Tope de saldo que rinde ($)"
            tipo="pesos"
            valor={s.cuentaTope}
            limites={LIMITES_SUPUESTOS.cuentaTope}
            onCambio={(cuentaTope) => poner({ cuentaTope })}
            onVaciar={() => poner({ cuentaTope: null })}
            apoyo="Vacío, sin tope. Lo que pasa del tope no rinde. Solo cuenta en «Cuotas»."
          />
        </>
      )
    case 'plazo_fijo':
      return (
        <CampoTasa
          etiqueta="Tasa"
          tna={s.plazoFijoTna}
          limites={LIMITES_SUPUESTOS.plazoFijoTna}
          como={como}
          onCambio={(plazoFijoTna) => poner({ plazoFijoTna })}
          apoyo={`Interés cada 30 días. ${rinde(tnaATasa30(s.plazoFijoTna), tasa30ATea(tnaATasa30(s.plazoFijoTna)))}`}
        />
      )
    case 'uva':
      return (
        <>
          <CampoTasa
            etiqueta="Tasa además de la UVA"
            tna={s.uvaTna}
            limites={LIMITES_SUPUESTOS.uvaTna}
            como={como}
            onCambio={(uvaTna) => poner({ uvaTna })}
            apoyo={`Cada ${s.uvaPlazo} días el capital crece ${formatearPorcentaje(rendimientoUvaPorPlazo(s))}, entre UVA y tasa.`}
          />
          <Opciones
            etiqueta="Plazo (días)"
            valor={String(s.uvaPlazo)}
            opciones={PLAZOS_UVA.map((p) => ({ valor: String(p), texto: p }))}
            onCambio={(v) => {
              const uvaPlazo = PLAZOS_UVA.find((p) => String(p) === v)
              if (uvaPlazo) poner({ uvaPlazo })
            }}
          />
          <Opciones
            etiqueta="Variación de la UVA"
            valor={s.uvaVariacion === null ? 'inflacion' : 'propia'}
            opciones={[
              { valor: 'inflacion', texto: 'Igual a la inflación' },
              { valor: 'propia', texto: 'Otra' },
            ]}
            onCambio={(v) => poner({ uvaVariacion: v === 'propia' ? s.inflacion : null })}
          />
          {s.uvaVariacion !== null ? (
            <CampoNumero
              etiqueta="Variación de la UVA (% mensual)"
              tipo="porcentaje"
              valor={s.uvaVariacion}
              limites={LIMITES_SUPUESTOS.uvaVariacion}
              onCambio={(uvaVariacion) => poner({ uvaVariacion })}
            />
          ) : null}
        </>
      )
    case 'dolar':
      return (
        <>
          <CampoPrecargado campo="dolarPrecio" />
          <CampoNumero
            etiqueta="Cuánto sube el dólar (% mensual)"
            tipo="porcentaje"
            valor={s.dolarVariacion}
            limites={LIMITES_SUPUESTOS.dolarVariacion}
            onCambio={(dolarVariacion) => poner({ dolarVariacion })}
            apoyo="Es tu pronóstico: de esto depende todo el resultado del dólar."
          />
          <CampoNumero
            etiqueta="Inflación en dólares (% anual)"
            tipo="porcentaje"
            valor={s.dolarInflacion}
            limites={LIMITES_SUPUESTOS.dolarInflacion}
            onCambio={(dolarInflacion) => poner({ dolarInflacion })}
            apoyo="Solo se usa en la vista «US$ de hoy» del simulador."
          />
        </>
      )
    case 'prestamo':
      return (
        <CampoTasa
          etiqueta="Tasa que cobrás"
          tna={s.prestamoTna}
          limites={LIMITES_SUPUESTOS.prestamoTna}
          como={como}
          onCambio={(prestamoTna) => poner({ prestamoTna })}
          apoyo={`Cuotas cada 30 días. ${rinde(tnaATasa30(s.prestamoTna), tasa30ATea(tnaATasa30(s.prestamoTna)))}`}
        />
      )
  }
}
