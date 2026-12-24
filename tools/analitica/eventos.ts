/**
 * Los eventos que se miden, y **qué se puede mandar con cada uno**.
 *
 * ## La regla que este archivo vuelve imposible de romper
 *
 * ⊥ sale de acá **nada escrito por el usuario**: ⊥ títulos, ⊥ contenido, ⊥ nombres, ⊥ mails.
 * Solo IDs opacos, categorías de un conjunto cerrado, y números.
 *
 * Eso **⊥ se sostiene con disciplina** — se sostiene con tipos. Cada payload permite exactamente
 * los campos que permite ∴ `capturar('x', { titulo: nota.title })` **⊥ compila**. Una capa que
 * aceptara `Record<string, unknown>` dejaría pasar el título el día que alguien tenga apuro, y ⊥
 * habría forma de notarlo: el dato ya estaría en un servidor ajeno.
 *
 * ⚠️ **[COMPLETAR POR PROYECTO]** — el mapa de abajo es un EJEMPLO. Los eventos salen del dominio
 * real, y **5 alcanzan** para el primer embudo. Instrumentar todo produce datos que nadie mira.
 * Definir primero cuál es la **acción de valor**: el momento en que el usuario obtiene lo que vino
 * a buscar. Sin eso, un embudo ⊥ significa nada.
 */

/** Categorías de un conjunto CERRADO. Un `string` libre acá es por dónde se escapa el dato. */
export type Origen = 'manual' | 'import' | 'ia'

export interface MapaDeEventos {
  /** Ejemplo: ¿entra material? */
  item_creado: {
    origen: Origen
    /** El largo ⊥ es el contenido: distingue uso rápido de volcado sin exponer el texto. */
    largo: number
  }
  /** 🎯 Ejemplo de **acción de valor**. Solo IDs opacos. */
  accion_de_valor_completada: {
    item_id: string
    contenedor_id: string
  }
}

export type NombreDeEvento = keyof MapaDeEventos

/**
 * Claves que ⊥ pueden aparecer NUNCA en un payload.
 *
 * Los tipos ya lo impiden en TypeScript; esto cubre el borde donde ⊥ llegan: un `as any`, un
 * payload armado dinámicamente, o código que entre sin pasar por el compilador.
 */
export const CLAVES_PROHIBIDAS = [
  'titulo',
  'title',
  'contenido',
  'content',
  'texto',
  'text',
  'nombre',
  'name',
  'email',
  'mail',
  'telefono',
  'phone',
  'descripcion',
  'description',
] as const
