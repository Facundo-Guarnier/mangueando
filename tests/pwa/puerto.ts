import net from 'node:net'

/** Va aparte de `servidor.ts` a propósito: ese lee `PWA_PUERTO` al cargarse y ⊥ se puede recargar. */
export const PUERTO_BASE = 4173
export const HOST = '127.0.0.1'

/** ¿Se puede escuchar en `puerto`? (si algo ya lo tiene, ⊥) */
export function estaLibre(puerto: number): Promise<boolean> {
  return new Promise((resolve) => {
    const srv = net.createServer()
    srv.once('error', () => resolve(false))
    srv.listen(puerto, HOST, () => srv.close(() => resolve(true)))
  })
}

/** Primer puerto libre desde `desde` (hasta 50 intentos). */
export async function puertoLibre(desde: number): Promise<number> {
  for (let p = desde; p < desde + 50; p++) if (await estaLibre(p)) return p
  throw new Error(`PWA: sin puerto libre desde ${desde}.`)
}
