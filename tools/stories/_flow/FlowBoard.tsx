import type { ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'

interface Props {
  titulo: string
  /** Qué flujo es y dónde empieza. Un board sin esto es una galería de pantallas sueltas. */
  descripcion?: string
  children: ReactNode
}

/**
 * Varias pantallas **en fila y a escala**, para ver un flujo entero de un vistazo.
 *
 * ## Qué hueco tapa
 *
 * Ladle muestra **una** pantalla aislada, y eso es lo correcto para un componente. Pero un flujo
 * es **la relación entre pantallas**: qué viene después, qué se pierde al volver, si el paso 3
 * repite algo que el 1 ya pidió. Eso ⊥ se ve mirando de a una, por más que estén todas.
 *
 * ## 🔴 Lo que va adentro de los frames son los componentes REALES
 *
 * ⊥ una copia de la pantalla «para el board». Si el board renderiza una copia, es un Figma
 * adentro del repo: se desactualiza solo y nadie se entera. 🔗
 * `guarnold-hub/base-proyectos/docs/principles/herramientas-en-silo.md`.
 *
 * Renderizando el componente que se despacha, el board **⊥ puede mentir**: si la pantalla cambia,
 * el board cambia. Y ⊥ queda nada que «mover a producción» después.
 *
 * ∴ lo único mock son **los datos**, ⊥ la UI.
 */
export function FlowBoard({ titulo, descripcion, children }: Props) {
  return (
    <div className="min-h-screen bg-surface-container-low p-8">
      <header className="mb-6">
        <h2 className="text-lg font-semibold text-on-surface">{titulo}</h2>
        {descripcion && (
          <p className="mt-1 max-w-2xl text-sm text-on-surface-variant">{descripcion}</p>
        )}
      </header>

      {/* `items-start` y ⊥ `stretch`: los frames tienen alturas propias y ! respetarlas. */}
      <div className="flex items-start gap-6 overflow-x-auto pb-6">{children}</div>
    </div>
  )
}

/**
 * La transición entre dos frames. **El texto ⊥ es decoración**: es la decisión de UX.
 *
 * «El usuario toca Entrar» es una transición; «→» a secas ⊥ dice nada. Cuando una flecha ⊥ se
 * puede etiquetar, casi siempre es porque el paso ⊥ está decidido todavía.
 */
export function Transicion({ children }: { children?: ReactNode }) {
  return (
    <div className="flex shrink-0 flex-col items-center gap-2 self-center pt-8">
      <ArrowRight className="h-5 w-5 text-on-surface-variant" aria-hidden="true" />
      {children && (
        <span className="max-w-[120px] text-center text-[11px] leading-tight text-on-surface-variant">
          {children}
        </span>
      )}
    </div>
  )
}
