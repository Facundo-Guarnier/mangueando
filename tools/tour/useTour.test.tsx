import { describe, it, expect, vi, beforeEach, afterEach, onTestFinished } from 'vitest'
import { renderHook } from '@testing-library/react'
import { CLAVE_TOUR_VISTO, PASOS } from '@/tour/pasos'

/**
 * Lo que vale la pena testear de un tour ⊥ es que arranque: es que **⊥ rompa nada** cuando el
 * mundo ⊥ está como espera. Un tour que tira una excepción al montar la app deja al usuario sin
 * app por una feature decorativa — el peor cambio de riesgo posible.
 */

const drive = vi.fn()
// Tipada con el parametro: sin el, `mock.calls[0][0]` no existe para TS y el gate lo corta.
const driverMock = vi.fn((_config: unknown) => ({ drive }))

vi.mock('driver.js', () => ({ driver: (config: unknown) => driverMock(config) }))
vi.mock('driver.js/dist/driver.css', () => ({}))

// Inicializa i18next igual que `main.tsx`. Sin esto `t()` devuelve la CLAVE CRUDA, que es
// justo lo que el ultimo test verifica que no pase.
await import('@/i18n')

const { useTour } = await import('@/tour/useTour')

function anclar(nombre: string) {
  const el = document.createElement('button')
  el.setAttribute('data-tour', nombre)
  document.body.append(el)
}

beforeEach(() => {
  drive.mockClear()
  driverMock.mockClear()
  document.body.innerHTML = ''
  localStorage.clear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useTour', () => {
  it('espera a que monte un ancla que llega tarde (rutas `lazy()`)', async () => {
    // El caso real: `AppShell` monta y dispara el tour ANTES de que llegue el chunk de la ruta.
    // Antes de esto el tour filtraba una sola vez y arrancaba con 2 pasos de 3 — y el que se
    // perdia era el del FAB de captura, la accion central de la app. Como el tour se muestra
    // UNA VEZ en la vida del usuario, ese paso ⊥ lo vio nunca nadie.
    anclar(PASOS[1].ancla)
    anclar(PASOS[2].ancla)
    setTimeout(() => anclar(PASOS[0].ancla), 150)

    await renderHook(() => useTour()).result.current.arrancar()

    const config = driverMock.mock.calls[0]?.[0] as { steps: unknown[] } | undefined
    expect(config?.steps, 'el tour arrancó sin esperar al ancla que faltaba').toHaveLength(
      PASOS.length
    )
  })

  it('cancelar corta la espera — ⊥ queda tocando el DOM despues del unmount', async () => {
    // 🔴 Esto lo destapó el gate de pre-commit, ⊥ un test: el bucle de espera seguia hasta 2 s
    // DESPUES del teardown y reventaba con `document is not defined` — una promesa rechazada sin
    // dueño. En la app significa que el tour puede arrancar sobre una pantalla que el usuario ya
    // dejó. Solo se cachea con un test que cancele.
    anclar(PASOS[0].ancla) // falta una: el bucle ! entrar a esperar

    const corte = new AbortController()
    const promesa = renderHook(() => useTour()).result.current.arrancar(corte.signal)
    corte.abort()
    await promesa

    expect(drive, 'arrancó el tour a pesar de estar cancelado').not.toHaveBeenCalled()
  })

  it('⊥ arranca si ⊥ hay NINGUN ancla en el DOM', async () => {
    await renderHook(() => useTour()).result.current.arrancar()
    expect(drive).not.toHaveBeenCalled()
  })

  it('saltea los pasos cuyo ancla ⊥ está montada, en vez de romper', async () => {
    anclar(PASOS[0].ancla) // solo 1 de los 3

    await renderHook(() => useTour()).result.current.arrancar()

    expect(drive).toHaveBeenCalledOnce()
    const config = driverMock.mock.calls[0][0] as { steps: unknown[] }
    expect(config.steps).toHaveLength(1)
  })

  it('saltea las anclas montadas pero OCULTAS (sidebar con display:none en móvil)', async () => {
    // Regresión QA mobile 2026-10-17: el sidebar existe en el DOM con `hidden md:flex` y el tour
    // mostraba sus pasos flotando sobre cualquier pantalla. jsdom ⊥ tiene `checkVisibility`: se
    // simula el del navegador.
    PASOS.forEach((p) => anclar(p.ancla))
    const ocultas = new Set(PASOS.slice(1).map((p) => p.ancla))
    const proto = Element.prototype
    proto.checkVisibility = function (this: Element) {
      return !ocultas.has(this.getAttribute('data-tour') ?? '')
    }
    onTestFinished(() => {
      Reflect.deleteProperty(proto, 'checkVisibility')
    })

    await renderHook(() => useTour()).result.current.arrancar()

    const config = driverMock.mock.calls[0][0] as { steps: Array<{ element: () => Element }> }
    expect(config.steps).toHaveLength(1)
    expect(config.steps[0].element().getAttribute('data-tour')).toBe(PASOS[0].ancla)
  })

  it('con la misma ancla dos veces, resalta la que se VE (header en desktop, FAB en móvil)', async () => {
    anclar(PASOS[0].ancla)
    anclar(PASOS[0].ancla)
    const [oculta, visible] = Array.from(
      document.querySelectorAll(`[data-tour="${PASOS[0].ancla}"]`)
    )
    const proto = Element.prototype
    proto.checkVisibility = function (this: Element) {
      return this !== oculta
    }
    onTestFinished(() => {
      Reflect.deleteProperty(proto, 'checkVisibility')
    })

    await renderHook(() => useTour()).result.current.arrancar()

    const config = driverMock.mock.calls[0][0] as { steps: Array<{ element: () => Element }> }
    expect(config.steps[0].element()).toBe(visible)
  })

  it('arranca con todos los pasos si están todas las anclas', async () => {
    PASOS.forEach((p) => anclar(p.ancla))

    await renderHook(() => useTour()).result.current.arrancar()

    const config = driverMock.mock.calls[0][0] as { steps: unknown[] }
    expect(config.steps).toHaveLength(PASOS.length)
  })

  it('la primera vez arranca; con la marca puesta, ⊥', async () => {
    PASOS.forEach((p) => anclar(p.ancla))

    await renderHook(() => useTour()).result.current.arrancarSiEsPrimeraVez()
    expect(drive).toHaveBeenCalledOnce()

    localStorage.setItem(CLAVE_TOUR_VISTO, '1')
    drive.mockClear()

    await renderHook(() => useTour()).result.current.arrancarSiEsPrimeraVez()
    expect(drive).not.toHaveBeenCalled()
  })

  it('🔴 si localStorage TIRA al leer, ⊥ rompe el render', async () => {
    // Modo privado / cookies de sitio bloqueadas: `getItem` lanza, ⊥ devuelve null.
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('SecurityError')
      },
      setItem: () => {
        throw new Error('SecurityError')
      },
      clear: () => {},
    })
    PASOS.forEach((p) => anclar(p.ancla))

    await expect(
      renderHook(() => useTour()).result.current.arrancarSiEsPrimeraVez()
    ).resolves.toBeUndefined()
    // ⊥ se puede recordar → se asume visto. Molestar en cada carga es peor que ⊥ mostrarlo.
    expect(drive).not.toHaveBeenCalled()
  })

  it('marca visto al DESTRUIRSE, ⊥ solo al terminar', async () => {
    PASOS.forEach((p) => anclar(p.ancla))
    await renderHook(() => useTour()).result.current.arrancar()

    const config = driverMock.mock.calls[0][0] as { onDestroyed: () => void }
    // Cerrar con Esc o con la X también dispara onDestroyed: quien cerró el tour ⊥ quiere
    // volver a verlo, y marcarlo solo al terminar se lo mostraría de nuevo en cada carga.
    expect(config.onDestroyed).toBeTypeOf('function')
    config.onDestroyed()
    expect(localStorage.getItem(CLAVE_TOUR_VISTO)).toBe('1')
  })

  it('los pasos usan claves de i18n traducidas, ⊥ las claves crudas', async () => {
    PASOS.forEach((p) => anclar(p.ancla))
    await renderHook(() => useTour()).result.current.arrancar()

    const config = driverMock.mock.calls[0][0] as {
      steps: Array<{ popover: { title: string; description: string } }>
    }
    for (const step of config.steps) {
      expect(step.popover.title).not.toMatch(/^tour\./)
      expect(step.popover.description).not.toMatch(/^tour\./)
    }
  })
})
