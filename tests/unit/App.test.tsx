import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import App from '@/App'

it('la app monta y muestra su título', () => {
  render(<App />)
  expect(screen.getByRole('heading', { level: 1 })).toBeVisible()
})
