import { describe, it, expect, beforeEach, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * El service worker es el único código de la app que **⊥ pasa por el bundler ni por ningún test**:
 * `public/sw.js` se sirve tal cual, se registra solo en `PROD`, y el E2E corre contra `dev` ∴ hoy
 * nada lo ejecuta nunca. Este harness lo corre de verdad, con un `caches` falso.
 *
 * ⚠️ Lo que esto ⊥ prueba: que el navegador lo registre, que la segunda carga ande sin red, ni que
 * el manifest sea instalable. Eso necesita un browser real contra el build. Acá se fija el
 * comportamiento del handler, que es donde estaban los bugs.
 */

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const CODIGO = readFileSync(join(raiz, 'public', 'sw.js'), 'utf8')
const ORIGEN = 'https://guarnote.test'

class CacheFalso {
  guardado = new Map<string, Response>()
  /** TODO intento de `put`, incluso los que fallan: sin esto un `put` que tira pasa por verde. */
  intentos: Response[] = []

  /**
   * La red FALSA, ⊥ el `fetch` global de node.
   *
   * `addAll` usaba el global, y ⊥ se notaba porque ningún test disparaba el `install`. El primero
   * que lo hiciera habría salido a la red de verdad desde un test unitario — o fallado por una URL
   * relativa, que es el mismo problema disfrazado de otra cosa.
   */
  constructor(private red: typeof fetch) {}

  async match(pedido: Request | string) {
    return this.guardado.get(clave(pedido))
  }

  async put(pedido: Request | string, respuesta: Response) {
    this.intentos.push(respuesta)
    // Igual que el Cache API real: un 206 revienta. Si nadie lo filtra, es una promesa
    // rechazada sin dueño en cada request con `Range` (audio, video, PDFs grandes).
    if (respuesta.status === 206) throw new TypeError('Cannot cache a 206 response')
    this.guardado.set(clave(pedido), respuesta)
  }

  async addAll(urls: string[]) {
    for (const url of urls) {
      const r = await this.red(url)
      if (!r.ok) throw new TypeError(`addAll falló en ${url}`)
      this.guardado.set(new URL(url, ORIGEN).toString(), r)
    }
  }
}

function clave(pedido: Request | string) {
  const url = typeof pedido === 'string' ? pedido : pedido.url
  return new URL(url, ORIGEN).toString()
}

type Manejadores = Record<string, (evento: Record<string, unknown>) => void>

function cargarSW(fetchFalso: typeof fetch) {
  const manejadores: Manejadores = {}
  const cache = new CacheFalso(fetchFalso)
  const caches = {
    open: vi.fn(async () => cache),
    keys: vi.fn(async () => ['guarnote-pwa-v1']),
    delete: vi.fn(async () => true),
    match: vi.fn(async (p: Request | string) => cache.match(p)),
  }
  const self = {
    addEventListener: (nombre: string, fn: Manejadores[string]) => {
      manejadores[nombre] = fn
    },
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
    location: { origin: ORIGEN },
  }

  new Function('self', 'caches', 'fetch', CODIGO)(self, caches, fetchFalso)
  return { manejadores, cache, self }
}

/** Dispara el handler de `fetch` y devuelve lo que el SW decidió responder. */
async function pedir(
  manejadores: Manejadores,
  pedido: Request,
  extra: Record<string, unknown> = {}
) {
  // Lista y no `let`: TS no ve la asignación dentro del callback y deduce `null` (strictNullChecks).
  const respondidas: Promise<Response>[] = []
  manejadores.fetch({
    request: pedido,
    respondWith: (p: Promise<Response>) => {
      respondidas.push(p)
    },
    ...extra,
  })
  const ultima = respondidas[respondidas.length - 1]
  return ultima ? await ultima : null
}

/** Dispara el `install` y espera lo que el SW haya metido en `waitUntil`. */
async function instalar(manejadores: Manejadores) {
  const pendientes: Promise<unknown>[] = []
  manejadores.install({ waitUntil: (p: Promise<unknown>) => pendientes.push(p) })
  await Promise.all(pendientes)
}

const respuestaHtml = (html: string) =>
  new Response(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=UTF-8' } })

function assetDelOrigen(ruta = '/assets/app-abc123.js') {
  return new Request(`${ORIGEN}${ruta}`)
}

describe('service worker', () => {
  let respuestaDeRed: Response

  beforeEach(() => {
    respuestaDeRed = new Response('contenido bueno', { status: 200 })
  })

  it('el install cachea los chunks que pide el HTML, ⊥ solo la lista fija', async () => {
    /**
     * El bug que motivó esto, medido en `tests/pwa/` contra un Chromium real: **el offline ⊥
     * funcionaba hasta la tercera visita**, y ninguna señal lo decía.
     *
     * El SW se registra en el `load` ∴ cuando la primera carga pide `index.html` y sus chunks, el
     * SW todavía ⊥ controla nada y esos pedidos ⊥ pasan por él. El `install` cacheaba `CORE_ASSETS`
     * — 5 archivos, ninguno JS. Sin red después de UNA visita: el shell salía del cache, pedía
     * `/assets/index-<hash>.js`, ⊥ estaba, y el usuario veía una **pantalla en blanco**.
     *
     * Todas las piezas de la PWA presentes y el resultado ausente: por eso el test ⊥ mira que el
     * install "corra", mira que el cache termine con **lo que el HTML necesita para arrancar**.
     */
    const html =
      '<html><head><link rel="stylesheet" href="/assets/index-BbS4tTLw.css">' +
      '<link rel="modulepreload" href="/assets/vendor-react-_chFkF1j.js"></head>' +
      '<body><script src="/assets/index-C2OdaWjO.js"></script></body></html>'

    const red = vi.fn(async (url: string) => {
      if (String(url).includes('index.html') || url === '/')
        return new Response(html, { status: 200 })
      return new Response('contenido', { status: 200 })
    })
    const { manejadores, cache } = cargarSW(red as unknown as typeof fetch)

    await instalar(manejadores)

    const cacheado = [...cache.guardado.keys()].map((u) => new URL(u).pathname)
    // Los nombres llevan hash de build ∴ ⊥ pueden vivir en una lista fija del SW: salen del HTML,
    // que es lo único que sabe cuáles son los de ESTA build.
    expect(cacheado, 'el JS de arranque ⊥ quedó cacheado').toContain('/assets/index-C2OdaWjO.js')
    expect(cacheado, 'el chunk de vendor ⊥ quedó cacheado').toContain(
      '/assets/vendor-react-_chFkF1j.js'
    )
    expect(cacheado, 'el CSS ⊥ quedó cacheado').toContain('/assets/index-BbS4tTLw.css')
  })

  it('el install también cachea los chunks que el JS de arranque pide con import()', async () => {
    /**
     * Regresión 2026-12-04: todo lo autenticado pasó a un chunk aparte que la entrada pide con
     * `import()` apenas corre. `index.html` ⊥ lo nombra ∴ el install ⊥ lo cacheaba, y ese pedido
     * sale antes de que el SW controle la página ∴ tampoco entraba por el camino de `fetch`. Sin
     * red en la segunda visita: HTML y entrada del cache, y el chunk de la app VACÍO.
     *
     * Un solo nivel: lo que nombra ese chunk (las páginas `lazy()`) ⊥ se precarga — sería bajar
     * toda la app en el install.
     */
    const html = '<html><body><script src="/assets/index-C2OdaWjO.js"></script></body></html>'
    const entrada =
      'const d=["assets/AppAutenticada-COgrRPOh.js","assets/AppAutenticada-x1.css"];' +
      'import("./AppAutenticada-COgrRPOh.js")'
    const chunkApp = 'const p=["assets/NotesPage-Dk4vQdrs.js"]'

    const red = vi.fn(async (url: string) => {
      const u = String(url)
      if (u.includes('index.html') || u === '/') return new Response(html, { status: 200 })
      if (u.includes('index-C2OdaWjO.js')) return new Response(entrada, { status: 200 })
      if (u.includes('AppAutenticada-COgrRPOh.js')) return new Response(chunkApp, { status: 200 })
      return new Response('contenido', { status: 200 })
    })
    const { manejadores, cache } = cargarSW(red as unknown as typeof fetch)

    await instalar(manejadores)

    const cacheado = [...cache.guardado.keys()].map((u) => new URL(u).pathname)
    expect(cacheado, 'el chunk de la app ⊥ quedó cacheado').toContain(
      '/assets/AppAutenticada-COgrRPOh.js'
    )
    expect(cacheado, 'el CSS del chunk ⊥ quedó cacheado').toContain('/assets/AppAutenticada-x1.css')
    expect(cacheado, 'la entrada se perdió al leerle el texto').toContain(
      '/assets/index-C2OdaWjO.js'
    )
    expect(cacheado, 'siguió la cadena más de un nivel').not.toContain(
      '/assets/NotesPage-Dk4vQdrs.js'
    )
  })

  it('un asset que ⊥ baja ⊥ tumba el install entero', async () => {
    // Sin el `catch` por asset, un solo 404 rechaza el `waitUntil` ∴ el SW ⊥ se instala y la app
    // se queda SIN offline por un archivo — el modo de falla más caro posible para el más barato.
    const html =
      '<html><script src="/assets/roto-1.js"></script>' +
      '<script src="/assets/bueno-2.js"></script></html>'
    const red = vi.fn(async (url: string) => {
      if (String(url).includes('index.html') || url === '/')
        return new Response(html, { status: 200 })
      if (String(url).includes('roto')) return new Response('nope', { status: 404 })
      return new Response('contenido', { status: 200 })
    })
    const { manejadores, cache } = cargarSW(red as unknown as typeof fetch)

    await expect(instalar(manejadores)).resolves.toBeUndefined()

    const cacheado = [...cache.guardado.keys()].map((u) => new URL(u).pathname)
    expect(cacheado, 'el 404 se guardó en el cache').not.toContain('/assets/roto-1.js')
    expect(cacheado, 'el asset bueno se perdió por culpa del roto').toContain('/assets/bueno-2.js')
  })

  it('⊥ guarda en cache una respuesta de error', async () => {
    // El CACHE_NAME ⊥ cambia nunca ∴ un 404 guardado se sirve PRIMERO en cada carga posterior
    // (la estrategia devuelve lo cacheado antes de revalidar). Un chunk que fallo una vez
    // durante un deploy queda roto hasta que el usuario limpie los datos del sitio.
    const red = vi.fn(async () => new Response('no existe', { status: 404 }))
    const { manejadores, cache } = cargarSW(red as unknown as typeof fetch)

    await pedir(manejadores, assetDelOrigen())

    expect(cache.guardado.size, 'guardó una respuesta de error en el cache').toBe(0)
  })

  it('guarda las respuestas buenas', async () => {
    const red = vi.fn(async () => respuestaDeRed)
    const { manejadores, cache } = cargarSW(red as unknown as typeof fetch)

    await pedir(manejadores, assetDelOrigen())

    expect(cache.guardado.size).toBe(1)
  })

  it('⊥ intenta cachear una respuesta parcial (206)', async () => {
    // `cache.put` con un 206 TIRA. Sin filtro es una promesa rechazada sin dueño por cada
    // request con `Range` — lo que hace cualquier <video> o <audio>.
    const red = vi.fn(async () => new Response('trozo', { status: 206 }))
    const { manejadores, cache } = cargarSW(red as unknown as typeof fetch)

    await pedir(manejadores, assetDelOrigen('/media/clip.mp4'))
    await new Promise((r) => setTimeout(r, 10))

    expect(
      cache.intentos.map((r) => r.status),
      'intentó guardar una respuesta parcial'
    ).not.toContain(206)
  })

  it('la navegación refresca la copia offline del shell', async () => {
    // El `CACHE_NAME` ⊥ cambia nunca ∴ si el camino de navegación ⊥ reescribe `/index.html`,
    // la versión que se sirve sin red queda congelada en la del PRIMER install para siempre.
    const red = vi.fn(async () => respuestaHtml('<html>build nueva</html>'))
    const { manejadores, cache } = cargarSW(red as unknown as typeof fetch)

    // El constructor de `Request` prohíbe `mode: 'navigate'` (solo lo crea el navegador) ∴ se
    // arma a mano el objeto con lo único que el SW mira: url, método y modo.
    const navegacion = {
      url: `${ORIGEN}/projects`,
      method: 'GET',
      mode: 'navigate',
    } as unknown as Request
    await pedir(manejadores, navegacion)
    await new Promise((r) => setTimeout(r, 10))

    expect(await cache.guardado.get(`${ORIGEN}/index.html`)?.text()).toBe(
      '<html>build nueva</html>'
    )
  })

  it('un archivo que ya no está publicado no pisa al bueno: el sitio contesta 200 con el HTML', async () => {
    const red = vi
      .fn()
      .mockResolvedValueOnce(new Response('js bueno', { status: 200 }))
      .mockResolvedValueOnce(respuestaHtml('<html>la app</html>'))
      .mockRejectedValueOnce(new Error('sin red'))
    const { manejadores } = cargarSW(red as unknown as typeof fetch)

    await pedir(manejadores, assetDelOrigen())
    await pedir(manejadores, assetDelOrigen())
    await new Promise((r) => setTimeout(r, 10))
    const sinRed = await pedir(manejadores, assetDelOrigen())

    expect(await sinRed?.text()).toBe('js bueno')
  })

  it('el install no guarda como JS el HTML de un archivo que falta', async () => {
    const red = vi.fn(async (url: string) =>
      String(url).includes('index.html') || url === '/'
        ? respuestaHtml('<html><script src="/assets/viejo-1.js"></script></html>')
        : String(url).includes('viejo')
          ? respuestaHtml('<html>la app</html>')
          : new Response('contenido', { status: 200 })
    )
    const { manejadores, cache } = cargarSW(red as unknown as typeof fetch)

    await instalar(manejadores)

    expect([...cache.guardado.keys()]).not.toContain(`${ORIGEN}/assets/viejo-1.js`)
  })

  it('abrir una imagen en una pestaña no reemplaza a la app guardada', async () => {
    const red = vi.fn(
      async () => new Response('png', { status: 200, headers: { 'Content-Type': 'image/png' } })
    )
    const { manejadores, cache } = cargarSW(red as unknown as typeof fetch)

    await pedir(manejadores, {
      url: `${ORIGEN}/icono-192.png`,
      method: 'GET',
      mode: 'navigate',
    } as unknown as Request)
    await new Promise((r) => setTimeout(r, 10))

    expect(cache.guardado.has(`${ORIGEN}/index.html`)).toBe(false)
  })

  it('sirve lo cacheado cuando la red falla', async () => {
    const red = vi
      .fn()
      .mockResolvedValueOnce(new Response('contenido bueno', { status: 200 }))
      .mockRejectedValueOnce(new Error('sin red'))
    const { manejadores } = cargarSW(red as unknown as typeof fetch)

    await pedir(manejadores, assetDelOrigen())
    const segunda = await pedir(manejadores, assetDelOrigen())

    expect(await segunda?.text()).toBe('contenido bueno')
  })

  it('⊥ se mete con pedidos de otro origen', async () => {
    const red = vi.fn(async () => respuestaDeRed)
    const { manejadores } = cargarSW(red as unknown as typeof fetch)

    // Supabase, OpenRouter: si el SW los tocara, cachearia datos del usuario en disco.
    const respuesta = await pedir(manejadores, new Request('https://api.supabase.co/rest/v1/notes'))

    expect(respuesta).toBeNull()
  })

  it('⊥ se mete con los POST', async () => {
    const red = vi.fn(async () => respuestaDeRed)
    const { manejadores } = cargarSW(red as unknown as typeof fetch)

    const respuesta = await pedir(
      manejadores,
      new Request(`${ORIGEN}/assets/x.js`, { method: 'POST' })
    )

    expect(respuesta).toBeNull()
  })
})

/** Red minima para los tests que ⊥ miden el cacheo: todo 200 y sin assets en el HTML. */
function redOk() {
  return vi.fn(async (url: string) => {
    if (String(url).includes('index.html') || url === '/')
      return new Response('<html></html>', { status: 200 })
    return new Response('contenido', { status: 200 })
  }) as unknown as typeof fetch
}

describe('sw · ciclo de actualizacion', () => {
  it('el `install` ⊥ hace `skipWaiting()`: el SW nuevo ! esperar a que la app se lo pida', async () => {
    const { manejadores, self } = cargarSW(redOk())
    await instalar(manejadores)

    // Con `skipWaiting()` aca, el SW nuevo se activa solo y su `clients.claim()` toma la pestania
    // abierta — que sigue corriendo el JS de la build anterior. El primer `import()` diferido pide
    // un chunk que ya ⊥ existe en el servidor -> pantalla en blanco a mitad de uso.
    expect(self.skipWaiting).not.toHaveBeenCalled()
  })

  it('un mensaje `SKIP_WAITING` si lo hace — es el unico camino', () => {
    const { manejadores, self } = cargarSW(redOk())
    manejadores.message({ data: { type: 'SKIP_WAITING' } })
    expect(self.skipWaiting).toHaveBeenCalledTimes(1)
  })

  it('contesta su version, y la marca sigue puesta', () => {
    const { manejadores } = cargarSW(redOk())
    const puerto = { postMessage: vi.fn() }
    manejadores.message({ data: { type: 'VERSION' }, ports: [puerto] })

    // 🔴 En el ARCHIVO FUENTE la version es la marca literal: `version-sw.ts` la reemplaza en el
    // build. Si alguien la saca, el `sw.js` vuelve a ser byte-identico entre builds y el navegador
    // ⊥ detecta NUNCA una version nueva. El plugin tambien lo frena, pero esto lo dice en 40 ms.
    expect(puerto.postMessage).toHaveBeenCalledWith('__APP_VERSION__')
  })

  it('descarta un mensaje que declara otro origen, y acepta el de la propia app', () => {
    const { manejadores, self } = cargarSW(redOk())
    manejadores.message({ origin: 'https://otro.example', data: { type: 'SKIP_WAITING' } })
    expect(self.skipWaiting).not.toHaveBeenCalled()
    manejadores.message({ origin: ORIGEN, data: { type: 'SKIP_WAITING' } })
    expect(self.skipWaiting).toHaveBeenCalledTimes(1)
  })

  it('ignora mensajes que ⊥ entiende, sin romperse', () => {
    const { manejadores, self } = cargarSW(redOk())
    expect(() => manejadores.message({ data: undefined })).not.toThrow()
    expect(() => manejadores.message({ data: { type: 'CUALQUIERA' } })).not.toThrow()
    expect(self.skipWaiting).not.toHaveBeenCalled()
  })
})
