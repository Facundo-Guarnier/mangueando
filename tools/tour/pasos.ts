/**
 * QUÉ enseña el tour. **Esto es contenido, ⊥ código** — se edita sin tocar nada más.
 *
 * Reglas que hacen que el tour ⊥ se rompa solo:
 *
 * 1. `ancla` es un **`data-tour`**, ⊥ una clase de Tailwind ni un selector de estructura.
 *    Un `.flex.items-center > button:nth-child(2)` se rompe la próxima vez que alguien
 *    reordena el layout, y **⊥ hay error**: el paso simplemente ⊥ resalta nada.
 * 2. Los textos son **claves de i18n**, ⊥ literales. Un tour hardcodeado en castellano es la
 *    primera cosa que queda sin traducir. 🔗 `guarnold-hub/base-proyectos/docs/guides/i18n.md`.
 * 3. Un paso cuyo ancla ⊥ está en el DOM **se saltea** (ver `useTour`), ⊥ rompe el tour.
 *    Pasa siempre: elementos que dependen del viewport, o de que haya datos.
 */
export interface PasoTour {
  /** Valor del atributo `data-tour` del elemento a resaltar. */
  ancla: string
  /** Clave i18n del título. */
  titulo: string
  /** Clave i18n del cuerpo. */
  texto: string
}

export const PASOS: PasoTour[] = [
  {
    ancla: 'inbox-nuevo',
    titulo: 'tour.capturar.titulo',
    texto: 'tour.capturar.texto',
  },
  {
    ancla: 'nav-inbox',
    titulo: 'tour.inbox.titulo',
    texto: 'tour.inbox.texto',
  },
  {
    ancla: 'nav-proyectos',
    titulo: 'tour.proyectos.titulo',
    texto: 'tour.proyectos.texto',
  },
]

/** Clave de `localStorage`. Cambiarla vuelve a mostrar el tour a todo el mundo. */
export const CLAVE_TOUR_VISTO = 'app-tour-visto-v1'
