import { mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, it, expect } from 'vitest'
import {
  elegirCli,
  parsearEnv,
  conexionDesdeUrl,
  mensajeBaseCaida,
  anfitrionDocker,
  comandoDocker,
  contenedorDb,
  leerCacheSupa,
} from '../../../tools/scripts/stack-local.mjs'

describe('elegirCli', () => {
  it('en CI usa supabase aunque supa exista', () => {
    expect(elegirCli({ env: { CI: 'true' }, tieneSupa: true })).toBe('supabase')
  })
  it('fuera de CI, SUPABASE_CLI=supabase es un error: no hay CLI local', () => {
    expect(() => elegirCli({ env: { SUPABASE_CLI: 'supabase' }, tieneSupa: true })).toThrow(
      /sin acceso al server/
    )
  })
  it('con supa en el PATH usa supa', () => {
    expect(elegirCli({ env: {}, tieneSupa: true })).toBe('supa')
  })
  it('fuera de CI y sin supa falla en vez de caer a supabase local', () => {
    expect(() => elegirCli({ env: {}, tieneSupa: false })).toThrow(/sin acceso al server/)
  })
  it('CI gana sobre SUPABASE_CLI=supa', () => {
    expect(elegirCli({ env: { CI: '1', SUPABASE_CLI: 'supa' }, tieneSupa: true })).toBe('supabase')
  })
})

describe('parsearEnv', () => {
  it('lee claves con y sin comillas', () => {
    const r = parsearEnv(
      'API_URL="http://127.0.0.1:54321"\nDB_URL=postgresql://a:b@127.0.0.1:54322/postgres\n'
    )
    expect(r.API_URL).toBe('http://127.0.0.1:54321')
    expect(r.DB_URL).toBe('postgresql://a:b@127.0.0.1:54322/postgres')
  })
})

describe('conexionDesdeUrl', () => {
  it('separa host, puerto y permite cambiar usuario y base', () => {
    const c = conexionDesdeUrl('postgresql://postgres:postgres@127.0.0.1:54322/postgres', {
      usuario: 'supabase_admin',
      base: 'otra',
    })
    expect(c).toMatchObject({
      host: '127.0.0.1',
      port: '54322',
      usuario: 'supabase_admin',
      base: 'otra',
    })
  })
})

describe('mensajes', () => {
  it('piden supa start y no Docker Desktop', () => {
    expect(mensajeBaseCaida()).toContain('supa start')
    expect(mensajeBaseCaida()).not.toMatch(/Docker Desktop|supabase start/)
  })
})

describe('anfitrionDocker', () => {
  const sinCache = () => null
  it('STACK_SSH gana sobre SUPA_HOST y sobre el cache de supa', () => {
    const env = { STACK_SSH: 'uno', SUPA_HOST: 'dos' }
    expect(anfitrionDocker({ env, leerCache: () => 'tres' })).toBe('uno')
  })
  it('SUPA_HOST gana sobre el cache', () => {
    expect(anfitrionDocker({ env: { SUPA_HOST: 'dos' }, leerCache: () => 'tres' })).toBe('dos')
  })
  it('sin variables usa el alias que dejo supa', () => {
    expect(anfitrionDocker({ env: {}, leerCache: () => 'tres\n' })).toBe('tres')
  })
  it('sin nada no hay anfitrion (Docker local o CI)', () => {
    expect(anfitrionDocker({ env: {}, leerCache: sinCache })).toBeNull()
  })
  it('rechaza un valor que no es un alias (no se cuela a ssh)', () => {
    expect(
      anfitrionDocker({ env: { STACK_SSH: '-oProxyCommand=x' }, leerCache: sinCache })
    ).toBeNull()
    expect(anfitrionDocker({ env: { STACK_SSH: 'a b' }, leerCache: sinCache })).toBeNull()
  })
})

describe('comandoDocker', () => {
  it('sin anfitrion en CI es el docker del runner', () => {
    expect(comandoDocker(['ps'], null, { CI: 'true' })).toEqual(['docker', ['ps']])
  })
  it('sin anfitrion fuera de CI falla en vez de usar docker local', () => {
    expect(() => comandoDocker(['ps'], null, {})).toThrow(/sin acceso al server/)
  })
  it('con anfitrion va por ssh y cita cada argumento', () => {
    const [cmd, args] = comandoDocker(['exec', 'c', 'psql', '-c', "select 'a b'"], 'alias')
    expect(cmd).toBe('ssh')
    expect(args.slice(0, 5)).toEqual(['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', 'alias'])
    expect(args[5]).toBe(`'docker' 'exec' 'c' 'psql' '-c' 'select '\\''a b'\\'''`)
  })
})

describe('contenedorDb', () => {
  it('es el nombre que levanta el CLI', () => {
    expect(contenedorDb('mi-proyecto')).toBe('supabase_db_mi-proyecto')
  })
})

describe('leerCacheSupa', () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'supa-cache-'))
  const archivo = join(carpeta, 'supa-host.txt')
  afterAll(() => rmSync(carpeta, { recursive: true, force: true }))
  const conAntiguedad = (horas: number) => {
    writeFileSync(archivo, 'mi-alias\n')
    const fecha = new Date(Date.now() - horas * 3_600_000)
    utimesSync(archivo, fecha, fecha)
  }

  it('devuelve el alias si tiene menos de 4 h', () => {
    conAntiguedad(3)
    expect(leerCacheSupa(archivo)).toBe('mi-alias')
  })
  it('vencido no vale', () => {
    conAntiguedad(5)
    expect(leerCacheSupa(archivo)).toBeNull()
  })
  it('sin archivo no hay alias', () => {
    expect(leerCacheSupa(join(carpeta, 'no-existe.txt'))).toBeNull()
  })
})
