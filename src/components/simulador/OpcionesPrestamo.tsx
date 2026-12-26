import { CampoNumero } from '@/components/campos/CampoNumero'
import { Opciones } from '@/components/campos/Opciones'
import { cuotasDelPrestamo, LIMITES_SIMULADOR } from '@/motor/simulador'
import { useSimulador } from './useSimulador'

const SISTEMA = {
  frances: 'Cuota fija: al principio es casi todo interés. El más común en créditos personales.',
  aleman: 'Te devuelven el mismo capital cada mes: las cuotas arrancan altas y bajan.',
  americano: 'Cobrás solo interés, y el capital vuelve entero en la última cuota.',
}
const IMPAGO = {
  ninguno: 'Paga todas las cuotas en fecha.',
  solo_interes: 'Desde esa cuota paga solo el interés, y el capital queda adeudado.',
  total: 'Desde esa cuota no paga más nada.',
}

export function OpcionesPrestamo() {
  const { entrada, poner } = useSimulador()
  const cuotas = cuotasDelPrestamo(entrada.dias)
  const fueraDeLaSimulacion = entrada.impago !== 'ninguno' && entrada.impagoDesde > cuotas
  return (
    <>
      <Opciones
        etiqueta="Sistema"
        valor={entrada.sistema}
        opciones={[
          { valor: 'frances', texto: 'Francés' },
          { valor: 'aleman', texto: 'Alemán' },
          { valor: 'americano', texto: 'Americano' },
        ]}
        onCambio={(sistema) => poner({ sistema })}
        apoyo={SISTEMA[entrada.sistema]}
      />
      <Opciones
        etiqueta="Si reinvertís, cada cuota va a"
        valor={entrada.destino}
        opciones={[
          { valor: 'cuenta', texto: 'La cuenta' },
          { valor: 'plazo_fijo', texto: 'Plazo fijo' },
        ]}
        onCambio={(destino) => poner({ destino })}
      />
      <Opciones
        etiqueta="Si deja de pagar"
        valor={entrada.impago}
        opciones={[
          { valor: 'ninguno', texto: 'Paga todo' },
          { valor: 'solo_interes', texto: 'Solo interés' },
          { valor: 'total', texto: 'Nada' },
        ]}
        onCambio={(impago) => poner({ impago })}
        apoyo={IMPAGO[entrada.impago]}
      />
      {entrada.impago !== 'ninguno' ? (
        <>
          <CampoNumero
            etiqueta="Desde la cuota"
            tipo="entero"
            valor={entrada.impagoDesde}
            limites={LIMITES_SIMULADOR.impagoDesde}
            onCambio={(impagoDesde) => poner({ impagoDesde })}
            apoyo={
              fueraDeLaSimulacion
                ? `El préstamo tiene ${cuotas}: con ese número no hay impago.`
                : `De ${cuotas} en total.`
            }
          />
          <CampoNumero
            etiqueta="Cuánto esperás recuperar (%)"
            tipo="porcentaje"
            valor={entrada.impagoRecupera}
            limites={LIMITES_SIMULADOR.impagoRecupera}
            onCambio={(impagoRecupera) => poner({ impagoRecupera })}
            apoyo="Del capital que quede sin devolver."
          />
        </>
      ) : null}
    </>
  )
}
