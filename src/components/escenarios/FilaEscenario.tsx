import { EllipsisVertical } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { IconButton } from '@/components/ui/icon-button'
import type { Escenario } from '@/guardado/esquema'
import { formatearFecha, parsearInstante } from '@/lib/fechas'

interface Props {
  escenario: Escenario
  onAbrir: () => void
  onRenombrar: () => void
  onEliminar: () => void
}

export function FilaEscenario({ escenario, onAbrir, onRenombrar, onEliminar }: Props) {
  const creado = parsearInstante(escenario.creado)
  return (
    <li className="flex items-center gap-2 rounded-md bg-surface-container-highest py-2 pr-1 pl-3">
      <div className="min-w-0 flex-1">
        <p className="text-m3-body-lg wrap-anywhere text-on-surface">{escenario.nombre}</p>
        <p className="text-m3-body-sm text-on-surface-variant">
          {escenario.herramienta === 'cuotas' ? 'Cuotas' : 'Simulador'}
          {creado ? `, ${formatearFecha(creado)}` : ''}
        </p>
      </div>
      <Button variant="text" onClick={onAbrir} aria-label={`Abrir ${escenario.nombre}`}>
        Abrir
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton aria-label={`Más acciones de ${escenario.nombre}`}>
            <EllipsisVertical />
          </IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onRenombrar}>Renombrar</DropdownMenuItem>
          <DropdownMenuItem className="text-error" onSelect={onEliminar}>
            Eliminar
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  )
}
