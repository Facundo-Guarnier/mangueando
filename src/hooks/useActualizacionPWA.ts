import { useCallback, useEffect, useRef, useState } from 'react'

/** Cada 30 min se pide al SW si hay versión nueva; ver el poll dentro del effect. */
const INTERVALO_REVISION_MS = 30 * 60 * 1000

/**
 * Avisa cuando hay una versión nueva publicada, y la aplica **solo cuando el usuario lo pide**.
 *
 * ## Qué problema resuelve
 *
 * El service worker nuevo, si se activa solo, toma la pestaña que el usuario tiene abierta — con
 * el JS de la build anterior adentro. El primer `import()` diferido pide un chunk con el hash
 * viejo, que en el servidor ya ⊥ existe → pantalla en blanco a mitad de lo que estaba haciendo.
 * `public/sw.js` ⊥ hace `skipWaiting()` en el `install` justamente para eso: el SW nuevo queda
 * parado en `waiting` hasta que este hook se lo pide.
 *
 * 🔗 La otra mitad vive en `version-sw.ts`: sin la versión adentro del `sw.js`, el navegador ⊥
 * detecta nunca que hay algo nuevo y este hook ⊥ se dispara jamás. Las dos piezas se necesitan.
 *
 * ⚠️ Las dos trampas de este patrón, y cómo se evitan acá:
 *
 * 1. **El bucle de recarga.** `controllerchange` también dispara la PRIMERA vez que un SW toma
 *    control (el `clients.claim()` de la instalación inicial). Recargar ante cualquier
 *    `controllerchange` recarga la primera visita de todo el mundo, y si algo falla, en loop. Acá
 *    se recarga **solo si esta pestaña pidió la actualización** (`pedimosActualizar`), ⊥ ante el
 *    evento a secas.
 * 2. **El aviso que ⊥ vuelve a aparecer.** Si el SW nuevo terminó de instalarse mientras la app
 *    estaba cerrada, ⊥ hay `updatefound` que escuchar: el worker ya está en `waiting` al montar.
 *    Por eso se mira `registration.waiting` al arrancar, además de suscribirse al evento.
 */
export function useActualizacionPWA() {
  const [hayActualizacion, setHayActualizacion] = useState(false)
  const registro = useRef<ServiceWorkerRegistration | null>(null)
  const pedimosActualizar = useRef(false)

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return

    let vivo = true

    const marcarSiCorresponde = (sw: ServiceWorker | null) => {
      // `controller` ⊥ nulo = esta pestaña YA está controlada por un SW ∴ el que se acaba de
      // instalar es un reemplazo, ⊥ la instalación inicial. Sin esta condición, la primera visita
      // de cualquier usuario vería "hay una versión nueva" apenas entra.
      if (sw?.state === 'installed' && navigator.serviceWorker.controller && vivo) {
        setHayActualizacion(true)
      }
    }

    navigator.serviceWorker.ready
      .then((reg) => {
        if (!vivo) return
        registro.current = reg

        marcarSiCorresponde(reg.waiting)

        reg.addEventListener('updatefound', () => {
          const entrante = reg.installing
          if (!entrante) return
          entrante.addEventListener('statechange', () => marcarSiCorresponde(entrante))
        })
      })
      .catch(() => {
        // Sin SW ⊥ hay actualización que anunciar. ⊥ es un error de la app.
      })

    const alCambiarControlador = () => {
      if (!pedimosActualizar.current) return
      pedimosActualizar.current = false
      window.location.reload()
    }
    navigator.serviceWorker.addEventListener('controllerchange', alCambiarControlador)

    // El navegador revisa si hay SW nuevo en cada navegación, y como mucho una vez por día. En una
    // SPA que ⊥ navega nunca, eso puede ser un día entero. Al volver a la pestaña se pregunta.
    const alVolver = () => {
      if (document.visibilityState === 'visible') registro.current?.update().catch(() => {})
    }
    document.addEventListener('visibilitychange', alVolver)

    // Una PWA instalada puede quedarse abierta en primer plano horas sin cambiar de visibilidad, y
    // `visibilitychange` ⊥ dispara ahí. Este poll cubre ese caso. Si todavía ⊥ hay registro,
    // `registro.current` es nulo y es no-op.
    const revisarPeriodicamente = setInterval(
      () => registro.current?.update().catch(() => {}),
      INTERVALO_REVISION_MS
    )

    return () => {
      vivo = false
      navigator.serviceWorker.removeEventListener('controllerchange', alCambiarControlador)
      document.removeEventListener('visibilitychange', alVolver)
      clearInterval(revisarPeriodicamente)
    }
  }, [])

  const aplicar = useCallback(() => {
    const enEspera = registro.current?.waiting
    if (!enEspera) {
      // Puede pasar: el SW ya se activó por otro camino (se cerraron todas las pestañas). Recargar
      // es correcto igual y deja al usuario en la versión nueva.
      window.location.reload()
      return
    }
    pedimosActualizar.current = true
    enEspera.postMessage({ type: 'SKIP_WAITING' })
  }, [])

  return { hayActualizacion, aplicar }
}
