import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useActualizacionPWA } from '@/hooks/useActualizacionPWA'

/** Hay una versión nueva publicada. No se puede seguir con la vieja: sus archivos ya no están en el servidor. */
export function AvisoActualizacion() {
  const { hayActualizacion, aplicar } = useActualizacionPWA()
  return (
    <AlertDialog open={hayActualizacion}>
      <AlertDialogContent onEscapeKeyDown={(e) => e.preventDefault()}>
        <AlertDialogHeader>
          <AlertDialogTitle>Hay una versión nueva</AlertDialogTitle>
          <AlertDialogDescription>
            Actualizá para seguir. Lo que cargaste ya está guardado.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={aplicar}>Actualizar</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
