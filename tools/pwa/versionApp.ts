/**
 * Comparación de versiones del build (`AAAA.MM.DD-bNNN`, 🔗 `VERSIONADO.md`) y consulta de la
 * última publicada. Lo usa el APK: ahí ⊥ hay service worker que avise de una versión nueva, así
 * que la app compara su propia versión contra la que sirve la web.
 */

const FORMATO = /^(\d+)\.(\d+)\.(\d+)(?:-b(\d+))?$/

function partes(version: string): number[] | null {
  const m = FORMATO.exec(version.trim())
  if (!m) return null
  return [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4] ?? 0)]
}

/**
 * ¿`actual` es más vieja que `publicada`? Si alguna ⊥ se puede leer, `false`: ante la duda ⊥ se
 * bloquea a nadie (fail-open).
 */
export function esVersionVieja(actual: string, publicada: string): boolean {
  const a = partes(actual)
  const p = partes(publicada)
  if (!a || !p) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== p[i]) return a[i] < p[i]
  }
  return false
}

/**
 * Pide `version.json` a la web publicada (lo escribe `version-sw.ts` en cada build). Devuelve
 * `null` ante cualquier fallo —sin red, 404, JSON raro—: ⊥ es motivo para bloquear al usuario.
 */
export async function obtenerVersionPublicada(
  baseUrl: string | undefined,
  pedir: typeof fetch = fetch
): Promise<string | null> {
  if (!baseUrl) return null
  try {
    const res = await pedir(`${baseUrl.replace(/\/$/, '')}/version.json?t=${Date.now()}`, {
      cache: 'no-store',
    })
    if (!res.ok) return null
    const data: unknown = await res.json()
    const version = (data as { version?: unknown } | null)?.version
    return typeof version === 'string' ? version : null
  } catch {
    return null
  }
}
