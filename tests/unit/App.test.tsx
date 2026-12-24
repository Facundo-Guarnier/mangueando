import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import App from '@/App'
import { ProveedorTema } from '@/lib/proveedor-tema'

it('la app monta y muestra su título', () => {
  render(
    <ProveedorTema>
      <App />
    </ProveedorTema>
  )
  expect(screen.getByRole('heading', { level: 1, name: 'Mangueando' })).toBeVisible()
})
