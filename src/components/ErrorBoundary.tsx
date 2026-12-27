import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { reportarError } from '@/errores'

/**
 * Atrapa errores de RENDER y muestra algo en vez de dejar la pantalla en blanco.
 *
 * Sin esto, un error al renderizar desmonta el árbol entero: el usuario ve blanco, y el mensaje
 * muere en la consola de su navegador — nadie se entera de que pasó.
 *
 * ⚠️ Solo atrapa RENDER. ⊥ atrapa: handlers de eventos, `setTimeout`, ni promesas rechazadas.
 *    Eso necesita su propio `try/catch`. Ver `guarnold-hub/base-proyectos/docs/guides/estados-y-errores.md`.
 *
 * Es una clase porque React ⊥ tiene equivalente en hooks: `componentDidCatch` y
 * `getDerivedStateFromError` solo existen en componentes de clase.
 */

interface Props {
  children: ReactNode
  /** Qué mostrar en vez del árbol roto. Por defecto, la pantalla de abajo. */
  fallback?: (error: Error, reset: () => void) => ReactNode
  /** Para distinguir en el log qué parte de la app rompió. */
  nombre?: string
}

interface State {
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Este es el ÚNICO lugar donde un crash de render es interceptable, ∴ es donde se engancha el
    // reporte. `reportarError` ya loguea a consola y redacta antes de mandar nada afuera, así que
    // acá ⊥ hace falta un `console.error` propio.
    // ⊥ tragarse el error en silencio: un fallo es información.
    reportarError(error, {
      donde: `ErrorBoundary${this.props.nombre ? `: ${this.props.nombre}` : ''}`,
      // El stack de COMPONENTES es lo que dice qué se rompió; el de JS, minificado, ⊥ dice nada.
      extra: {
        componentes: (info.componentStack ?? '').split('\n').slice(0, 8).join('\n'),
      },
    })
  }

  private reset = () => this.setState({ error: null })

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    if (this.props.fallback) return this.props.fallback(error, this.reset)

    return (
      <div
        role="alert"
        className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-6 text-center text-on-surface"
      >
        <div className="space-y-2">
          <h2 className="text-m3-headline-sm text-on-surface">Algo se rompió en esta pantalla</h2>
          <p className="max-w-md text-m3-body-md text-on-surface-variant">
            El resto de la app sigue funcionando. Podés reintentar, y si vuelve a pasar, recargar.
          </p>
        </div>

        <div className="flex gap-2">
          <Button onClick={this.reset}>Reintentar</Button>
          <Button variant="outline" onClick={() => window.location.reload()}>
            Recargar
          </Button>
        </div>

        {/* El detalle técnico existe pero ⊥ ocupa la pantalla: el usuario ve un mensaje
            accionable, y quien reporta el bug puede abrir esto y copiarlo. */}
        <details className="mt-2 max-w-full text-left">
          <summary className="state-layer block cursor-pointer rounded-md px-3 py-3 text-m3-label-lg text-on-surface-variant focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary">
            Detalle técnico
          </summary>
          <pre className="mt-2 max-w-full overflow-x-auto rounded-md bg-surface-container-highest p-3 text-m3-body-sm text-on-surface">
            {error.message}
          </pre>
        </details>
      </div>
    )
  }
}
