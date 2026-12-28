import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '@/App'
import { CLAVE } from '@/guardado/almacen'
import { ProveedorTema } from '@/lib/proveedor-tema'
import { SEMILLA_DEL_TEMA, SEMILLAS } from '@/lib/semillas'

const montar = (ruta = '/') =>
  render(
    <ProveedorTema semillaDelTema={SEMILLA_DEL_TEMA} semillas={SEMILLAS}>
      <MemoryRouter initialEntries={[ruta]}>
        <App />
      </MemoryRouter>
    </ProveedorTema>
  )

const campo = (nombre: RegExp) => screen.getByRole('textbox', { name: nombre })
async function escribir(nombre: RegExp, texto: string) {
  await userEvent.clear(campo(nombre))
  await userEvent.type(campo(nombre), texto)
}
const guardado = () => JSON.parse(localStorage.getItem(CLAVE) ?? 'null')

/** Con la máquina ocupada, dibujar una pantalla en diferido puede pasar los tiempos por defecto. */
const CON_CARGA = { timeout: 15_000 }
vi.setConfig({ testTimeout: 20_000 })

// Compilar los archivos de las pantallas en diferido tarda más que cualquier prueba: se hace una vez, antes.
beforeAll(async () => {
  await Promise.all([import('@/paginas/Simulador'), import('@/paginas/Supuestos')])
}, 60_000)

beforeEach(() => {
  localStorage.clear()
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
  // Sin red: la app tiene que andar igual.
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
  vi.stubGlobal(
    'matchMedia',
    vi.fn((q: string) => ({
      matches: false,
      media: q,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
})
afterEach(() => vi.unstubAllGlobals())

describe('Cuotas', () => {
  it('sin red, da el veredicto del ejemplo con los valores iniciales', async () => {
    montar()
    expect(screen.queryByText(/Conviene/)).toBeNull()
    await escribir(/Precio al contado/, '885.000')
    await userEvent.click(screen.getByRole('radio', { name: 'Total en cuotas' }))
    await escribir(/Total en cuotas/, '1.000.000')

    const n = Array.from({ length: 12 }, (_, i) => 1e6 / 12 / (1 + (0.27 * 30) / 365) ** (i + 1))
    const diferencia = Math.round(885_000 - n.reduce((a, b) => a + b))
    expect(screen.getByText(/Conviene en cuotas/).textContent).toContain(
      diferencia.toLocaleString('es-AR')
    )
  })

  it('un campo inválido se marca y el resultado sigue con el último válido', async () => {
    montar()
    await userEvent.click(screen.getByRole('button', { name: 'Probar con un ejemplo' }))
    const antes = screen.getByText(/Conviene en cuotas/).textContent
    await escribir(/Precio al contado/, 'abc')
    expect(campo(/Precio al contado/)).toBeInvalid()
    expect(screen.getByText(/Se calcula con 885\.000/)).toBeInTheDocument()
    expect(screen.getByText(/Conviene en cuotas/).textContent).toBe(antes)
    expect(guardado().cuotas.contado).toBe(885_000)
  })

  it('al subir la inflación se da vuelta la lectura contra la inflación, y el veredicto no', async () => {
    montar()
    await userEvent.click(screen.getByRole('button', { name: 'Probar con un ejemplo' }))
    const veredicto = screen.getByText(/Conviene en cuotas/).textContent
    await escribir(/^Inflación \(/, '1')
    expect(screen.getByText(/Con 1% por mes, conviene el contado/)).toBeInTheDocument()
    expect(screen.getByText(/Contra la inflación da al revés/)).toBeInTheDocument()
    await escribir(/^Inflación \(/, '3')
    expect(screen.getByText(/Con 3% por mes, convienen las cuotas/)).toBeInTheDocument()
    expect(screen.queryByText(/Contra la inflación da al revés/)).toBeNull()
    expect(screen.getByText(/Conviene en cuotas/).textContent).toBe(veredicto)
  })

  it('el préstamo arranca apagado y al activarlo avisa del riesgo', async () => {
    montar()
    await userEvent.click(screen.getByRole('button', { name: 'Probar con un ejemplo' }))
    const grupo = screen.getByRole('group', { name: 'Alternativas que compiten' })
    const prestamo = within(grupo).getByRole('button', { name: 'Préstamo' })
    expect(prestamo).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(prestamo)
    expect(screen.getByText('El préstamo puede no volver')).toBeInTheDocument()
  })

  it('vaciar el tope es «sin tope», no tope 0', async () => {
    montar()
    await userEvent.click(screen.getByRole('button', { name: /^Cuenta remunerada/ }))
    await escribir(/Tope de saldo/, '1.000.000')
    expect(guardado().supuestos.cuentaTope).toBe(1_000_000)
    await userEvent.clear(campo(/Tope de saldo/))
    expect(guardado().supuestos.cuentaTope).toBeNull()
  })
})

describe('Escenarios', () => {
  it('guarda, cambia la compra y al abrirlo vuelve lo guardado', async () => {
    montar()
    await userEvent.click(screen.getByRole('button', { name: 'Probar con un ejemplo' }))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    const dialogo = screen.getByRole('dialog')
    await userEvent.type(within(dialogo).getByRole('textbox', { name: 'Nombre' }), 'Heladera')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Guardar' }))
    await escribir(/Precio al contado/, '500000')

    await userEvent.click(screen.getByRole('button', { name: 'Escenarios guardados' }))
    await userEvent.click(screen.getByRole('button', { name: 'Abrir Heladera' }))
    await waitFor(() => expect(campo(/Precio al contado/)).toHaveValue('885.000'))
  })

  it('un archivo inválido dice qué está mal y no borra nada', async () => {
    montar()
    await userEvent.click(screen.getByRole('button', { name: 'Probar con un ejemplo' }))
    const antes = guardado()
    await userEvent.click(screen.getByRole('button', { name: 'Escenarios guardados' }))
    fireEvent.change(screen.getByLabelText('Archivo de escenarios'), {
      target: { files: [new File(['{"a":1}'], 'x.json')] },
    })
    expect(await screen.findByText(/no es de escenarios de Mangueando/)).toBeInTheDocument()
    expect(guardado()).toEqual(antes)
  })
})

describe('Simulador', () => {
  it('muestra el valor de referencia del plazo fijo y oculta una curva', async () => {
    montar('/simulador')
    const tarjeta = await screen.findByRole('button', { name: /^Plazo fijo\s*\$/ }, CON_CARGA)
    const esperado = 100_000 * (1 + (0.27 * 30) / 365) ** 3
    expect(tarjeta.textContent).toContain(`$\u00a0${Math.round(esperado).toLocaleString('es-AR')}`)
    await userEvent.click(tarjeta)
    expect(tarjeta).toHaveAttribute('aria-pressed', 'false')
    expect(guardado().simulador.ocultas).toEqual(['plazo_fijo'])
  })

  it('avisa cuando la duración corta un plazo', async () => {
    montar('/simulador')
    await screen.findByText('Punto de partida', {}, CON_CARGA)
    expect(screen.queryByText('La duración corta un plazo')).toBeNull()
    await escribir(/Duración/, '100')
    expect(screen.getByText('La duración corta un plazo')).toBeInTheDocument()
  })
})

it('Supuestos: sin red avisa y ofrece reintentar', async () => {
  montar('/supuestos')
  expect(
    await screen.findByText('No se pudo llegar al Banco Central', {}, CON_CARGA)
  ).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Reintentar' })).toBeEnabled()
})

it('Supuestos: si el BCRA responde mal, sigue con el último dato guardado y muestra su fecha', async () => {
  const dato = (valor: number) => ({ valor, fecha: '2026-10-31' })
  localStorage.setItem(
    'mangueando:bcra:v1',
    JSON.stringify({
      consultado: 0,
      dolar: dato(1500),
      inflacionMensual: dato(0.02),
      inflacionEsperada: dato(0.0225),
    })
  )
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(() => Promise.resolve(new Response('{}')))
  )
  montar('/supuestos')
  expect(
    await screen.findByText('El Banco Central no respondió bien', {}, CON_CARGA)
  ).toBeInTheDocument()
  expect(campo(/^Inflación \(/)).toHaveValue('2,25')
  expect(campo(/^Dólar hoy/)).toHaveValue('1.500')
  expect(screen.getAllByText(/31\/10\/2026/).length).toBeGreaterThan(0)
})

it('en todas las pantallas están el pie de marca y el selector de tema', async () => {
  montar()
  for (const destino of ['Cuotas', 'Simulador', 'Supuestos']) {
    await userEvent.click(screen.getAllByRole('link', { name: destino })[0])
    await screen.findByRole('heading', { level: 1 }, CON_CARGA)
    expect(screen.getByText(`v${__APP_VERSION__}`)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Guarnold/ })).toHaveAttribute(
      'href',
      'https://guarnold.com.ar'
    )
    expect(screen.getAllByRole('button', { name: /tema/i })).toHaveLength(1)
  }
})
