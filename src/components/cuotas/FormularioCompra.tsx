import { ShoppingCart } from 'lucide-react'
import { CampoConAtajos } from '@/components/campos/CampoConAtajos'
import { CampoNumero } from '@/components/campos/CampoNumero'
import { Opciones } from '@/components/campos/Opciones'
import { CardSeccion } from '@/components/card-seccion'
import { cambiarCarga } from '@/estado/cambios'
import { useApp } from '@/estado/contexto'
import type { DatosCuotas } from '@/guardado/esquema'
import { formatearPesos } from '@/lib/numeros'
import { importeDesdeTotal, LIMITES_COMPRA } from '@/motor/cuotas'

const CUOTAS = [3, 6, 12, 18].map((n) => ({ valor: n, texto: String(n) }))
const PRIMERA = [
  { valor: 0, texto: 'Hoy' },
  { valor: 30, texto: '30 días' },
  { valor: 45, texto: '45 días' },
]

export function FormularioCompra() {
  const { datos, cambiar } = useApp()
  const c = datos.cuotas
  const poner = (cambios: Partial<DatosCuotas>) =>
    cambiar((d) => ({ ...d, cuotas: { ...d.cuotas, ...cambios } }))
  const porTotal = c.carga === 'total'

  return (
    <CardSeccion titulo="La compra" icono={<ShoppingCart />}>
      <CampoNumero
        etiqueta="Precio al contado ($)"
        tipo="pesos"
        valor={c.contado}
        limites={LIMITES_COMPRA.contado}
        onCambio={(contado) => poner({ contado })}
        apoyo="Lo que te cobran hoy, con el descuento incluido."
      />
      <CampoConAtajos
        etiqueta="Cantidad de cuotas"
        tipo="entero"
        valor={c.cuotas}
        limites={LIMITES_COMPRA.cuotas}
        onCambio={(cuotas) => poner({ cuotas })}
        atajos={CUOTAS}
      />
      <Opciones
        etiqueta="Qué precio tenés"
        valor={c.carga}
        opciones={[
          { valor: 'importe', texto: 'Cada cuota' },
          { valor: 'total', texto: 'Total en cuotas' },
        ]}
        onCambio={(carga) => cambiar((d) => ({ ...d, cuotas: cambiarCarga(d.cuotas, carga) }))}
      />
      <CampoNumero
        key={c.carga}
        etiqueta={porTotal ? 'Total en cuotas ($)' : 'Importe de cada cuota ($)'}
        tipo="pesos"
        valor={c.monto}
        limites={LIMITES_COMPRA.importeCuota}
        onCambio={(monto) => poner({ monto })}
        apoyo={
          c.monto === null
            ? undefined
            : porTotal
              ? `${c.cuotas} de ${formatearPesos(importeDesdeTotal(c.monto, c.cuotas))}.`
              : `En total, ${formatearPesos(c.monto * c.cuotas)}.`
        }
      />
      <CampoConAtajos
        etiqueta="Días hasta la primera cuota"
        tipo="entero"
        valor={c.diasPrimera}
        limites={LIMITES_COMPRA.diasPrimera}
        onCambio={(diasPrimera) => poner({ diasPrimera })}
        atajos={PRIMERA}
        apoyo="Con tarjeta, los que faltan para el vencimiento del resumen."
      />
    </CardSeccion>
  )
}
