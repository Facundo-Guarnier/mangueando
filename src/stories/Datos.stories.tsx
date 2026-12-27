import type { Story } from '@ladle/react'
import { ListaEscenarios } from '@/components/escenarios/ListaEscenarios'
import { TarjetaSerie } from '@/components/simulador/TarjetaSerie'
import { CampoPrecargado } from '@/components/supuestos/CampoPrecargado'
import type { EstadoBcra } from '@/estado/contexto'
import type { Origen } from '@/guardado/esquema'
import { DATOS_INICIALES } from '@/guardado/iniciales'
import { AppDePrueba } from './AppDePrueba'

const BCRA: EstadoBcra = {
  datos: {
    consultado: 0,
    inflacionMensual: { valor: 0.019, fecha: '2026-11-30' },
    inflacionEsperada: { valor: 0.0175, fecha: '2026-11-30' },
    dolar: { valor: 1480, fecha: '2026-12-23' },
  },
  consultando: false,
  error: null,
  reintentar: () => {},
}

const conOrigen = (inflacion: Origen) => ({
  ...DATOS_INICIALES,
  origenes: { ...DATOS_INICIALES.origenes, inflacion },
})

export default { title: 'Datos y series' }

export const DatoDelBcra: Story = () => (
  <AppDePrueba bcra={BCRA} inicial={conOrigen({ tipo: 'bcra', fecha: '2026-11-30' })}>
    <CampoPrecargado campo="inflacion" />
  </AppDePrueba>
)
export const DatoEscritoAMano: Story = () => (
  <AppDePrueba bcra={BCRA} inicial={conOrigen({ tipo: 'manual' })}>
    <CampoPrecargado campo="inflacion" />
  </AppDePrueba>
)
export const DatoInicial: Story = () => (
  <AppDePrueba>
    <CampoPrecargado campo="dolarPrecio" />
  </AppDePrueba>
)
export const SinEscenarios: Story = () => (
  <AppDePrueba>
    <ListaEscenarios />
  </AppDePrueba>
)
export const TarjetasDeSerie: Story = () => (
  <div className="grid grid-cols-2 gap-2">
    <TarjetaSerie
      id="cuenta"
      valor="$ 105,05"
      ganancia={{ texto: '+$ 5,05', signo: 1 }}
      nota="Se puede retirar cualquier día"
      esMayor
      visible
      onAlternar={() => {}}
    />
    <TarjetaSerie
      id="dolar"
      valor="$ 98,10"
      ganancia={{ texto: '-$ 1,90', signo: -1 }}
      nota="Curva oculta"
      esMayor={false}
      visible={false}
      onAlternar={() => {}}
    />
  </div>
)
