import { esVersionVieja, obtenerVersionPublicada } from '@/lib/versionApp'

describe('esVersionVieja', () => {
  it.each([
    ['2026.10.12-b101', '2026.10.12-b102', true],
    ['2026.10.11-b200', '2026.10.12-b1', true],
    ['2026.9.30-b5', '2026.10.1-b1', true],
    ['2026.10.12-b102', '2026.10.12-b102', false],
    ['2026.10.12-b103', '2026.10.12-b102', false],
    ['2026.10.12', '2026.10.12-b1', true],
  ])('%s vs %s → %s', (actual, publicada, esperado) => {
    expect(esVersionVieja(actual, publicada)).toBe(esperado)
  })

  it('versión ilegible → false (fail-open)', () => {
    expect(esVersionVieja('0.0.0-dev', '2026.10.12-b1')).toBe(false)
    expect(esVersionVieja('2026.10.12-b1', 'basura')).toBe(false)
  })
})

describe('obtenerVersionPublicada', () => {
  const respuesta = (ok: boolean, cuerpo: unknown) =>
    vi
      .fn()
      .mockResolvedValue({ ok, json: () => Promise.resolve(cuerpo) }) as unknown as typeof fetch

  it('lee version.json de la URL base', async () => {
    const pedir = respuesta(true, { version: '2026.10.12-b9' })
    expect(await obtenerVersionPublicada('https://x.test/', pedir)).toBe('2026.10.12-b9')
    expect(String((pedir as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0])).toMatch(
      /^https:\/\/x\.test\/version\.json\?t=\d+$/
    )
  })

  it.each([
    ['sin URL', undefined, respuesta(true, { version: '1' })],
    ['HTTP no ok', 'https://x.test', respuesta(false, {})],
    ['JSON sin version', 'https://x.test', respuesta(true, {})],
    [
      'red caída',
      'https://x.test',
      vi.fn().mockRejectedValue(new Error('x')) as unknown as typeof fetch,
    ],
  ])('%s → null', async (_n, url, pedir) => {
    expect(await obtenerVersionPublicada(url, pedir)).toBeNull()
  })
})
