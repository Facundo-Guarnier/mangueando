import { Opciones } from '@/components/campos/Opciones'
import { useSimulador } from './useSimulador'

export function OpcionesPlazoFijo() {
  const { entrada, poner } = useSimulador()
  return (
    <Opciones
      etiqueta="El interés"
      valor={entrada.plazoFijoAcumula ? 'acumula' : 'aparte'}
      opciones={[
        { valor: 'acumula', texto: 'Se reinvierte' },
        { valor: 'aparte', texto: 'Se aparta' },
      ]}
      onCambio={(v) => poner({ plazoFijoAcumula: v === 'acumula' })}
      apoyo={
        entrada.plazoFijoAcumula
          ? 'Se suma al capital, y el mes siguiente rinde más.'
          : 'Lo cobrás aparte y el capital queda igual.'
      }
    />
  )
}
