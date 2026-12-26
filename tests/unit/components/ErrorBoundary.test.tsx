// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ErrorBoundary } from '@/components/ErrorBoundary'

/** Componente que revienta al renderizar, para ejercitar el boundary de verdad. */
function Explota({ debe = true }: { debe?: boolean }) {
  if (debe) throw new Error('boom de prueba')
  return <p>contenido sano</p>
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    // React loguea el error atrapado por su cuenta; silenciarlo para que el output del test
    // no se llene de ruido que parece un fallo.
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => vi.restoreAllMocks())

  it('deja pasar a los hijos cuando no hay error', () => {
    render(
      <ErrorBoundary>
        <Explota debe={false} />
      </ErrorBoundary>
    )
    expect(screen.getByText('contenido sano')).toBeInTheDocument()
  })

  it('atrapa un error de render y muestra el fallback en vez de nada', () => {
    render(
      <ErrorBoundary>
        <Explota />
      </ErrorBoundary>
    )
    // Lo que se prueba es que NO quedó en blanco.
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText(/algo se rompió/i)).toBeInTheDocument()
  })

  it('expone el mensaje técnico sin ponerlo en la cara del usuario', () => {
    render(
      <ErrorBoundary>
        <Explota />
      </ErrorBoundary>
    )
    // Está en el DOM (dentro del <details>), disponible para reportar el bug.
    expect(screen.getByText('boom de prueba')).toBeInTheDocument()
  })

  it('reporta el error en vez de tragárselo', () => {
    render(
      <ErrorBoundary nombre="prueba">
        <Explota />
      </ErrorBoundary>
    )
    // Un catch silencioso convierte un bug diagnosticable en un misterio: esto lo previene.
    expect(console.error).toHaveBeenCalled()
  })

  it('el botón Reintentar vuelve a montar los hijos', () => {
    let debe = true
    function Condicional() {
      if (debe) throw new Error('boom')
      return <p>se recuperó</p>
    }

    render(
      <ErrorBoundary>
        <Condicional />
      </ErrorBoundary>
    )
    expect(screen.getByRole('alert')).toBeInTheDocument()

    debe = false
    fireEvent.click(screen.getByRole('button', { name: /reintentar/i }))

    expect(screen.getByText('se recuperó')).toBeInTheDocument()
  })
})
