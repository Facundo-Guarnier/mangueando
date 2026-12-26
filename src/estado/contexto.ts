import { createContext, useContext } from 'react'
import type { DatosBcra } from '@/datos/bcra'
import type { AvisoGuardado } from '@/guardado/almacen'
import type { Datos } from '@/guardado/esquema'

export interface EstadoBcra {
  /** Lo último que se sabe, de esta consulta o de una anterior. */
  datos: DatosBcra | null
  consultando: boolean
  error: unknown
  reintentar: () => void
}

export interface EstadoApp {
  datos: Datos
  cambiar: (cambio: (d: Datos) => Datos) => void
  bcra: EstadoBcra
  /** Por qué no se está guardando, o qué pasó al leer. */
  aviso: AvisoGuardado
}

export const ContextoApp = createContext<EstadoApp | null>(null)

export function useApp(): EstadoApp {
  const estado = useContext(ContextoApp)
  if (!estado) throw new Error('useApp se usa adentro de ProveedorApp')
  return estado
}
