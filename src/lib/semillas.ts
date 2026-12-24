import tema from '../../tema-m3.json'
import { SEMILLAS_PREDETERMINADAS, type SemillaTema } from '@/lib/tema-dinamico'

/** El color con el que se generó el tema de la app (`tema-m3.json`). */
export const SEMILLA_DEL_TEMA = tema.semilla

/** Los colores que ofrece el selector: primero el de la app, después los del registro de UI. */
export const SEMILLAS: SemillaTema[] = [
  { id: 'verde-azulado', nombre: 'Verde azulado', semilla: SEMILLA_DEL_TEMA },
  ...SEMILLAS_PREDETERMINADAS,
]
