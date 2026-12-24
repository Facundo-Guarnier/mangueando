import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { aFechaISO, formatearFecha, hoy, parsearFecha, parsearInstante } from '@/lib/fechas'

const ZONA = process.env.TZ

// Al oeste de Greenwich: es donde `new Date('YYYY-MM-DD')` cae en el día anterior.
beforeEach(() => {
  process.env.TZ = 'America/Argentina/Buenos_Aires'
})

afterEach(() => {
  if (ZONA === undefined) delete process.env.TZ
  else process.env.TZ = ZONA
  vi.useRealTimers()
})

describe('fechas', () => {
  it('una fecha de calendario conserva el día', () => {
    expect(aFechaISO(parsearFecha('2026-08-26')!)).toBe('2026-08-26')
    expect(formatearFecha(parsearFecha('2026-08-26')!)).toBe('26/08/2026')
  })

  it.each(['2026-02-31', '2026-13-01', '26/08/2026', '2026-08-26T10:00:00Z', ''])(
    'rechaza %j como fecha de calendario',
    (texto) => {
      expect(parsearFecha(texto)).toBeNull()
    }
  )

  it('un instante cae en el día local, no en el de UTC', () => {
    expect(aFechaISO(parsearInstante('2026-08-26T02:00:00Z')!)).toBe('2026-08-25')
    expect(aFechaISO(parsearInstante('2026-08-26 02:00:00.123456+00')!)).toBe('2026-08-25')
  })

  it('un instante sin zona horaria se rechaza', () => {
    expect(parsearInstante('2026-08-26T02:00:00')).toBeNull()
    expect(parsearInstante('2026-08-26')).toBeNull()
  })

  it('hoy es el día local aunque en UTC ya sea mañana', () => {
    vi.useFakeTimers()
    vi.setSystemTime(Date.UTC(2026, 7, 27, 1))
    expect(hoy()).toBe('2026-08-26')
  })
})
