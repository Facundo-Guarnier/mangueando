import { Wallet } from 'lucide-react'
import { CampoConAtajos } from '@/components/campos/CampoConAtajos'
import { CampoNumero } from '@/components/campos/CampoNumero'
import { Opciones } from '@/components/campos/Opciones'
import { CardSeccion } from '@/components/card-seccion'
import { CampoPrecargado } from '@/components/supuestos/CampoPrecargado'
import { LIMITES_SIMULADOR } from '@/motor/simulador'
import { useSimulador } from './useSimulador'

const DURACIONES = [30, 90, 180, 365].map((d) => ({ valor: d, texto: String(d) }))

export function FormularioInicial() {
  const { entrada, poner } = useSimulador()
  return (
    <CardSeccion titulo="Punto de partida" icono={<Wallet />}>
      <CampoNumero
        etiqueta="Capital inicial ($)"
        tipo="pesos"
        valor={entrada.capital}
        limites={LIMITES_SIMULADOR.capital}
        onCambio={(capital) => poner({ capital })}
      />
      <CampoConAtajos
        etiqueta="Duración (días)"
        tipo="entero"
        valor={entrada.dias}
        limites={LIMITES_SIMULADOR.dias}
        onCambio={(dias) => poner({ dias })}
        atajos={DURACIONES}
      />
      <CampoNumero
        etiqueta="Aporte cada 30 días ($)"
        tipo="pesos"
        valor={entrada.aporte}
        limites={LIMITES_SIMULADOR.aporte}
        onCambio={(aporte) => poner({ aporte })}
      />
      {entrada.aporte > 0 ? (
        <Opciones
          etiqueta="El aporte"
          valor={entrada.aporteConInflacion ? 'sube' : 'fijo'}
          opciones={[
            { valor: 'fijo', texto: 'Queda fijo' },
            { valor: 'sube', texto: 'Sube con la inflación' },
          ]}
          onCambio={(v) => poner({ aporteConInflacion: v === 'sube' })}
        />
      ) : null}
      <CampoPrecargado campo="inflacion" />
    </CardSeccion>
  )
}
