import { useState } from 'react'
import { Campo } from '@/components/campo'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

const LARGO_MAXIMO = 80

interface Props {
  titulo: string
  descripcion: string
  inicial?: string
  accion: string
  onCerrar: () => void
  onAceptar: (nombre: string) => void
}

/** Pide el nombre de un escenario. Se monta abierto: quien lo usa lo monta solo cuando hace falta. */
export function DialogoNombre({
  titulo,
  descripcion,
  inicial = '',
  accion,
  onCerrar,
  onAceptar,
}: Props) {
  const [nombre, setNombre] = useState(inicial)
  const [falta, setFalta] = useState(false)
  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (nombre.trim()) onAceptar(nombre.trim())
            else setFalta(true)
          }}
        >
          <DialogHeader>
            <DialogTitle>{titulo}</DialogTitle>
            <DialogDescription>{descripcion}</DialogDescription>
          </DialogHeader>
          <Campo
            etiqueta="Nombre"
            value={nombre}
            maxLength={LARGO_MAXIMO}
            placeholder="Heladera en 12 cuotas"
            error={falta && !nombre.trim() ? 'Escribí un nombre.' : undefined}
            onChange={(e) => setNombre(e.target.value)}
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="text">
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit">{accion}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
