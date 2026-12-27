import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { consultarBcra, guardarCacheBcra, leerCacheBcra, VIGENCIA_MS } from '@/datos/bcra'
import { aplicarBcra } from './cambios'
import { ContextoApp } from './contexto'
import { crearTienda } from './tienda'

const estaVencido = (consultado: number | undefined) =>
  consultado === undefined || Date.now() - consultado > VIGENCIA_MS

export function ProveedorApp({ children }: { children: ReactNode }) {
  const [bcra, setBcra] = useState(leerCacheBcra)
  const [tienda] = useState(() => crearTienda((d) => (bcra ? aplicarBcra(d, bcra) : d)))
  const { datos, aviso } = useSyncExternalStore(tienda.suscribir, tienda.leer)

  /** Sube con cada consulta que hay que hacer; 0 = alcanza con lo guardado. */
  const [consulta, setConsulta] = useState(() => (estaVencido(bcra?.consultado) ? 1 : 0))
  const [consultando, setConsultando] = useState(consulta > 0)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    if (consulta === 0) return
    let vigente = true
    consultarBcra(Date.now())
      .then((nuevos) => {
        if (!vigente) return
        guardarCacheBcra(nuevos)
        setBcra(nuevos)
        tienda.cambiar((d) => aplicarBcra(d, nuevos))
      })
      .catch((e: unknown) => {
        if (vigente) setError(e)
      })
      .finally(() => {
        if (vigente) setConsultando(false)
      })
    return () => {
      vigente = false
    }
  }, [consulta, tienda])

  const reintentar = useCallback(() => {
    setError(null)
    setConsultando(true)
    setConsulta((n) => n + 1)
  }, [])

  const valor = useMemo(
    () => ({
      datos,
      aviso,
      cambiar: tienda.cambiar,
      bcra: { datos: bcra, consultando, error, reintentar },
    }),
    [datos, aviso, tienda, bcra, consultando, error, reintentar]
  )
  return <ContextoApp.Provider value={valor}>{children}</ContextoApp.Provider>
}
