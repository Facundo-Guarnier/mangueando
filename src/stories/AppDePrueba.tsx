import { useMemo, useState, type ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { ContextoApp, type EstadoApp, type EstadoBcra } from '@/estado/contexto'
import type { Datos } from '@/guardado/esquema'
import { DATOS_INICIALES } from '@/guardado/iniciales'

const SIN_BCRA: EstadoBcra = { datos: null, consultando: false, error: null, reintentar: () => {} }

/** El estado de la app en memoria: el catálogo no toca lo guardado ni consulta al BCRA. */
export function AppDePrueba({
  inicial = DATOS_INICIALES,
  bcra = SIN_BCRA,
  children,
}: {
  inicial?: Datos
  bcra?: EstadoBcra
  children: ReactNode
}) {
  const [datos, setDatos] = useState(inicial)
  const estado = useMemo<EstadoApp>(
    () => ({ datos, cambiar: (cambio) => setDatos(cambio), bcra, aviso: null }),
    [datos, bcra]
  )
  return (
    <MemoryRouter>
      <ContextoApp.Provider value={estado}>{children}</ContextoApp.Provider>
    </MemoryRouter>
  )
}
