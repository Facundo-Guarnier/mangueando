import { useRef, useState } from 'react'
import { Bookmark, Download, TriangleAlert, Upload } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useConfirmar } from '@/components/dialogo-confirmar'
import { EstadoVacio } from '@/components/estado-vacio'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/sonner'
import { abrirEscenario } from '@/estado/cambios'
import { useApp } from '@/estado/contexto'
import type { Escenario } from '@/guardado/esquema'
import { exportarEscenarios, leerArchivo, sumarEscenarios } from '@/guardado/intercambio'
import { descargarTexto } from '@/lib/descargar-texto'
import { hoy } from '@/lib/fechas'
import { DialogoNombre } from './DialogoNombre'
import { FilaEscenario } from './FilaEscenario'

const TAMANO_MAXIMO = 5 * 1024 * 1024

/** Los escenarios guardados y el archivo para pasarlos a otro dispositivo. */
export function ListaEscenarios({ onAbierto }: { onAbierto?: () => void }) {
  const { datos, cambiar } = useApp()
  const navegar = useNavigate()
  const [confirmacion, confirmar] = useConfirmar()
  const [renombrando, setRenombrando] = useState<Escenario | null>(null)
  const [problema, setProblema] = useState<string | null>(null)
  const archivo = useRef<HTMLInputElement>(null)
  const { escenarios } = datos

  function abrir(e: Escenario) {
    const antes = datos
    cambiar((d) => abrirEscenario(d, e))
    navegar(`/${e.herramienta}`)
    toast(`Abriste «${e.nombre}» con sus tasas y su inflación`, {
      action: {
        label: 'Deshacer',
        // Solo lo que cambió al abrir: los escenarios quedan como estén.
        onClick: () => cambiar((d) => ({ ...antes, escenarios: d.escenarios })),
      },
    })
    onAbierto?.()
  }

  async function eliminar(e: Escenario) {
    const si = await confirmar({
      titulo: `¿Eliminar «${e.nombre}»?`,
      descripcion: 'No se puede recuperar.',
      destructivo: true,
    })
    if (si) cambiar((d) => ({ ...d, escenarios: d.escenarios.filter((otro) => otro.id !== e.id) }))
  }

  async function importar(elegido: File) {
    setProblema(null)
    if (elegido.size > TAMANO_MAXIMO) return setProblema('El archivo es demasiado grande.')
    let texto: string
    try {
      texto = await elegido.text()
    } catch {
      return setProblema('No se pudo leer el archivo.')
    }
    const leido = leerArchivo(texto)
    if (!leido.ok) return setProblema(leido.motivo)
    const { escenarios: todos, sumados } = sumarEscenarios(escenarios, leido.escenarios, () =>
      crypto.randomUUID()
    )
    cambiar((d) => ({ ...d, escenarios: todos }))
    toast(
      sumados === 0
        ? 'Ya tenías todos los escenarios del archivo'
        : sumados === 1
          ? 'Se sumó 1 escenario'
          : `Se sumaron ${sumados} escenarios`
    )
  }

  return (
    <div className="grid gap-4">
      {escenarios.length === 0 ? (
        <EstadoVacio
          className="py-6"
          icono={Bookmark}
          titulo="Todavía no guardaste ninguno"
          ayuda="Cargá una compra o una simulación y tocá «Guardar» para volver a verla después."
        />
      ) : (
        <ul className="grid gap-2">
          {escenarios.map((e) => (
            <FilaEscenario
              key={e.id}
              escenario={e}
              onAbrir={() => abrir(e)}
              onRenombrar={() => setRenombrando(e)}
              onEliminar={() => void eliminar(e)}
            />
          ))}
        </ul>
      )}

      {problema ? (
        <Alert variant="destructive" role="alert">
          <TriangleAlert />
          <AlertTitle>No se importó nada</AlertTitle>
          <AlertDescription>{problema}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-wrap justify-end gap-2">
        <input
          ref={archivo}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="Archivo de escenarios"
          onChange={(e) => {
            const elegido = e.target.files?.[0]
            // Vaciarlo deja volver a elegir el mismo archivo después de corregirlo.
            e.target.value = ''
            if (elegido) void importar(elegido)
          }}
        />
        <Button variant="text" onClick={() => archivo.current?.click()}>
          <Upload />
          Importar
        </Button>
        <Button
          variant="text"
          disabled={escenarios.length === 0}
          onClick={() => descargarTexto(`mangueando-${hoy()}.json`, exportarEscenarios(escenarios))}
        >
          <Download />
          Exportar
        </Button>
      </div>

      {renombrando ? (
        <DialogoNombre
          titulo="Renombrar escenario"
          descripcion="Cambia solo el nombre."
          inicial={renombrando.nombre}
          accion="Renombrar"
          onCerrar={() => setRenombrando(null)}
          onAceptar={(nombre) => {
            const { id } = renombrando
            cambiar((d) => ({
              ...d,
              escenarios: d.escenarios.map((e) => (e.id === id ? { ...e, nombre } : e)),
            }))
            setRenombrando(null)
          }}
        />
      ) : null}
      {confirmacion}
    </div>
  )
}
