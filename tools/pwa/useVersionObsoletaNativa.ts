import { useEffect, useState } from 'react'
import { esPlataformaNativa } from '@/lib/plataforma'
import { esVersionVieja, obtenerVersionPublicada } from '@/lib/versionApp'

const INTERVALO_REVISION_MS = 30 * 60 * 1000

/**
 * ¿El APK corre una versión más vieja que la publicada? Solo en nativo: en la web lo resuelve
 * `useActualizacionPWA` con el service worker. Se revisa al abrir, al volver a primer plano y cada
 * 30 min. Una vez detectada ⊥ se baja la bandera: la única salida es instalar el APK nuevo.
 */
export function useVersionObsoletaNativa(): boolean {
  const [obsoleta, setObsoleta] = useState(false)

  useEffect(() => {
    if (!esPlataformaNativa()) return
    let vivo = true

    const revisar = async () => {
      const publicada = await obtenerVersionPublicada(import.meta.env.VITE_SITE_URL as string)
      if (vivo && publicada && esVersionVieja(__APP_VERSION__, publicada)) setObsoleta(true)
    }

    void revisar()
    const alVolver = () => {
      if (document.visibilityState === 'visible') void revisar()
    }
    document.addEventListener('visibilitychange', alVolver)
    const intervalo = setInterval(() => void revisar(), INTERVALO_REVISION_MS)

    return () => {
      vivo = false
      document.removeEventListener('visibilitychange', alVolver)
      clearInterval(intervalo)
    }
  }, [])

  return obsoleta
}
