import { TriangleAlert } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'

/** Cada dato es válido, pero juntos dan un número que no se puede mostrar. */
export function AvisoSinResultado() {
  return (
    <Alert variant="destructive">
      <TriangleAlert />
      <AlertTitle>No se puede calcular con estos valores</AlertTitle>
      <AlertDescription>
        El resultado sale de rango. Revisá los importes y las tasas: alguno es demasiado grande o
        demasiado chico.
      </AlertDescription>
    </Alert>
  )
}
