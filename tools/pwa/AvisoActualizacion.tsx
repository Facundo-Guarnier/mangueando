import { useTranslation } from 'react-i18next'
import { useActualizacionPWA } from '@/hooks/useActualizacionPWA'
import { useVersionObsoletaNativa } from '@/hooks/useVersionObsoletaNativa'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

/**
 * Dónde bajar el APK nuevo. La pone el workflow que lo arma (`apk-android.yml`, derivada del repo)
 * ∴ este archivo ⊥ nombra ningún proyecto. Sin ella —un build nativo local— se manda a la web, que
 * es el único otro lugar que seguro existe.
 */
function urlUltimoApk(): string | undefined {
  return (
    (import.meta.env.VITE_URL_DESCARGA_APK as string | undefined) ||
    (import.meta.env.VITE_SITE_URL as string | undefined)
  )
}

/**
 * El aviso de "hay una versión nueva". **Bloquea la app**: ⊥ se puede cerrar ni seguir usando la
 * versión vieja. Toda versión nueva es obligatoria (decisión del owner, 2026-10-12).
 *
 * - Web/PWA: el service worker nuevo está en `waiting`; el botón lo activa y recarga.
 * - APK: ⊥ hay service worker, así que la app compara su versión con la publicada; el botón lleva
 *   al release con el APK nuevo.
 *
 * 🔴 Esto revierte el «sin auto-recarga, a propósito» anterior. Costo aceptado: al actualizar se
 * pierde lo que el usuario tenga sin guardar. Lo que sigue en pie es que la recarga solo ocurre si
 * la pidió esta pestaña (ver `useActualizacionPWA`): la primera visita ⊥ bloquea ni recarga.
 */
export function AvisoActualizacion() {
  const { hayActualizacion, aplicar } = useActualizacionPWA()
  const apkObsoleto = useVersionObsoletaNativa()
  const { t } = useTranslation()

  if (!hayActualizacion && !apkObsoleto) return null

  return (
    <AlertDialog open>
      <AlertDialogContent onEscapeKeyDown={(e) => e.preventDefault()}>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('actualizacion.titulo')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t(apkObsoleto ? 'actualizacion.detalleApk' : 'actualizacion.detalle')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {apkObsoleto ? (
            <AlertDialogAction asChild>
              <a href={urlUltimoApk()} target="_blank" rel="noopener noreferrer">
                {t('actualizacion.accionApk')}
              </a>
            </AlertDialogAction>
          ) : (
            <AlertDialogAction onClick={aplicar}>{t('actualizacion.accion')}</AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
