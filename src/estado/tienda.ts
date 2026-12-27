import {
  CLAVE,
  guardarDatos,
  interpretarGuardado,
  leerDatos,
  type AvisoGuardado,
} from '@/guardado/almacen'
import type { Datos } from '@/guardado/esquema'

export interface Foto {
  datos: Datos
  aviso: AvisoGuardado
}

/** Los datos en memoria, que se guardan en cada cambio y siguen a los de otras pestañas. */
export function crearTienda(preparar: (d: Datos) => Datos) {
  const lectura = leerDatos()
  let foto: Foto = { ...lectura, datos: preparar(lectura.datos) }
  const avisar = new Set<() => void>()

  const publicar = (nueva: Foto) => {
    foto = nueva
    avisar.forEach((f) => f())
  }
  const alCambiarEnOtraPestana = (e: StorageEvent) => {
    if (e.key !== CLAVE || e.newValue === null) return
    const datos = interpretarGuardado(e.newValue)
    if (datos) publicar({ ...foto, datos })
  }

  return {
    leer: () => foto,
    suscribir(f: () => void) {
      if (avisar.size === 0) window.addEventListener('storage', alCambiarEnOtraPestana)
      avisar.add(f)
      return () => {
        avisar.delete(f)
        if (avisar.size === 0) window.removeEventListener('storage', alCambiarEnOtraPestana)
      }
    },
    cambiar(cambio: (d: Datos) => Datos) {
      const datos = cambio(foto.datos)
      if (datos === foto.datos) return
      publicar({ datos, aviso: guardarDatos(datos) ? foto.aviso : 'sin_acceso' })
    },
  }
}
