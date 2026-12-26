import { useState } from 'react'
import { FolderOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { IconButton } from '@/components/ui/icon-button'
import { toast } from '@/components/ui/sonner'
import { crearEscenario } from '@/estado/cambios'
import { useApp } from '@/estado/contexto'
import type { Escenario } from '@/guardado/esquema'
import { DialogoNombre } from './DialogoNombre'
import { ListaEscenarios } from './ListaEscenarios'

interface Props {
  herramienta: Escenario['herramienta']
  /** Todavía no hay nada que valga la pena guardar. */
  sinDatos?: boolean
}

/** Guardar lo que está en pantalla y volver a lo guardado. Va en el encabezado de cada herramienta. */
export function AccionesEscenario({ herramienta, sinDatos = false }: Props) {
  const { cambiar } = useApp()
  const [abierto, setAbierto] = useState<'guardar' | 'lista' | null>(null)
  return (
    <>
      <IconButton aria-label="Escenarios guardados" onClick={() => setAbierto('lista')}>
        <FolderOpen />
      </IconButton>
      <Button disabled={sinDatos} onClick={() => setAbierto('guardar')}>
        Guardar
      </Button>

      {abierto === 'guardar' ? (
        <DialogoNombre
          titulo="Guardar escenario"
          descripcion="Queda en este dispositivo, con las tasas y la inflación de ahora."
          accion="Guardar"
          onCerrar={() => setAbierto(null)}
          onAceptar={(nombre) => {
            const base = { id: crypto.randomUUID(), nombre, creado: new Date().toISOString() }
            cambiar((d) => ({
              ...d,
              escenarios: [crearEscenario(d, herramienta, base), ...d.escenarios],
            }))
            setAbierto(null)
            toast(`Se guardó «${nombre}»`, {
              action: { label: 'Ver', onClick: () => setAbierto('lista') },
            })
          }}
        />
      ) : null}

      <Dialog open={abierto === 'lista'} onOpenChange={(si) => setAbierto(si ? 'lista' : null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Escenarios guardados</DialogTitle>
            <DialogDescription>Abrir uno trae también sus tasas y su inflación.</DialogDescription>
          </DialogHeader>
          <ListaEscenarios onAbierto={() => setAbierto(null)} />
        </DialogContent>
      </Dialog>
    </>
  )
}
