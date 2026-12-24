import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Invariante de seguridad: **una edge function con `verify_jwt = false` ! autenticar por su cuenta.**
 *
 * `verify_jwt = false` apaga la verificación que hace la PLATAFORMA antes de invocar la función.
 * Es legítimo —hace falta cuando la función necesita el header crudo, o atiende un flujo previo al
 * login— pero mueve la responsabilidad adentro del código. Si esa función ⊥ chequea, queda
 * **invocable por cualquiera en internet**: en las de IA eso es la tarjeta de crédito de otro
 * quemando tokens; en `gn-git-sync`, acceso a un repo ajeno.
 *
 * Hoy las 3 que lo apagan autentican bien (verificado a mano el 2026-08-26). Este test ⊥ arregla
 * nada: existe para **la próxima**. El modo de falla que cubre es agregar una función con
 * `verify_jwt = false` y olvidarse del chequeo — algo que ⊥ rompe ningún test, ⊥ falla el build, y
 * ⊥ se nota hasta que aparece en la factura.
 *
 * ⚠️ Es un chequeo ESTÁTICO: mira que el código llame a `auth.getUser()`. ⊥ prueba que lo haga
 * bien ni que corte el flujo — eso lo cubre el review. Distingue "hay un chequeo" de "⊥ hay
 * ninguno", que es el salto que importa.
 */

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const DIR_FUNCIONES = join(raiz, 'supabase', 'functions')
const CONFIG = join(raiz, 'supabase', 'config.toml')

/** Funciones con `verify_jwt = false` en config.toml. El default de la plataforma es `true`. */
function sinVerificacionDePlataforma(): string[] {
  const toml = readFileSync(CONFIG, 'utf8')
  const sinComentarios = toml.replace(/^\s*#.*$/gm, '')

  return [...sinComentarios.matchAll(/\[functions\.([\w-]+)\]([\s\S]*?)(?=\n\[|$)/g)]
    .filter(([, , cuerpo]) => /verify_jwt\s*=\s*false/.test(cuerpo))
    .map(([, nombre]) => nombre)
}

function funcionesEnDisco(): string[] {
  return readdirSync(DIR_FUNCIONES, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('_'))
    .map((e) => e.name)
}

/** Señales de que la función valida la sesión ella misma. */
function autenticaSola(nombre: string): boolean {
  const index = join(DIR_FUNCIONES, nombre, 'index.ts')
  if (!existsSync(index)) return false
  const codigo = readFileSync(index, 'utf8')
  return /auth\s*\.\s*getUser\s*\(/.test(codigo)
}

describe('Edge functions: quien apaga verify_jwt ! autenticar solo', () => {
  it('el config nombra funciones que existen en disco', () => {
    // Una seccion `[functions.x]` para una funcion borrada es config muerta que ⊥ hace nada,
    // y peor: hace creer que x esta configurada.
    const enDisco = funcionesEnDisco()
    for (const nombre of sinVerificacionDePlataforma()) {
      expect(enDisco, `config.toml nombra \`${nombre}\`, que ⊥ existe`).toContain(nombre)
    }
  })

  it.each(sinVerificacionDePlataforma())(
    '`%s` tiene verify_jwt=false ∴ ! validar la sesión en su código',
    (nombre) => {
      expect(
        autenticaSola(nombre),
        `\`${nombre}\` apaga verify_jwt y ⊥ se le encuentra un \`auth.getUser()\`. ` +
          `Asi queda invocable por cualquiera: o autentica, o se le saca el verify_jwt=false.`
      ).toBe(true)
    }
  )

  it('⊥ quedó ninguna función fuera del análisis', () => {
    // Si esto falla es que hay funciones nuevas: revisar a mano si necesitan seccion propia.
    const enDisco = funcionesEnDisco()
    expect(enDisco.length).toBeGreaterThan(0)
    for (const nombre of enDisco) {
      expect(existsSync(join(DIR_FUNCIONES, nombre, 'index.ts'))).toBe(true)
    }
  })
})

/**
 * Un secreto con default literal ⊥ es un default: es una contraseña pública.
 *
 * Leer una variable de entorno y caer a un literal cuando falta se lee como una comodidad para
 * desarrollo. Lo que hace en un deploy sin esa variable puesta es aceptar como válida **una
 * constante que está escrita en este repo** — y del otro lado del chequeo hay un camino que corre
 * con `service_role` y gasta la clave de IA del dueño de la nota.
 *
 * Caso real (2026-08-27): estaba así en `gn-ai-assistant`, que además tiene `verify_jwt = false`
 * ∴ la plataforma ⊥ filtraba nada antes. Y ⊥ había forma de notarlo: la variable ⊥ figuraba en
 * `.env.example` ni en ningún doc, y el sistema **funciona igual** con el default puesto.
 */
const NOMBRES_SENSIBLES = /SECRET|TOKEN|PASSWORD|API_?KEY|PRIVATE/i

/** `Deno.env.get("X") || "literal"` y su variante con `??`, en una o dos líneas. */
const DEFAULT_LITERAL =
  /Deno\s*\.\s*env\s*\.\s*get\(\s*["'`]([A-Z0-9_]+)["'`]\s*\)\s*(?:\|\||\?\?)\s*["'`]([^"'`]*)["'`]/g

describe('Edge functions: ningun secreto cae a un valor literal', () => {
  it.each(funcionesEnDisco())('`%s`', (nombre) => {
    const index = join(DIR_FUNCIONES, nombre, 'index.ts')
    const codigo = readFileSync(index, 'utf8')

    const culpables = [...codigo.matchAll(DEFAULT_LITERAL)]
      .filter(([, variable]) => NOMBRES_SENSIBLES.test(variable))
      .map(([, variable, valor]) => `${variable} → "${valor}"`)

    expect(
      culpables,
      `\`${nombre}\` acepta un valor por defecto para un secreto: ${culpables.join(', ')}. ` +
        `Sin la variable puesta en el deploy, esa constante —que esta en el repo— es la contrasenia valida. ` +
        `Que falle cerrado: sin secreto, sin camino privilegiado.`
    ).toEqual([])
  })
})

/**
 * Toda variable de entorno que lea una edge function ! estar documentada.
 *
 * Esto ⊥ es prolijidad. `WEBHOOK_SECRET` era, hasta el 2026-08-27, lo único que separaba de
 * internet a un camino que corre con `service_role` — y sus dos únicas menciones en todo el repo
 * eran los propios valores por defecto. ⊥ figuraba en `.env.example`, ⊥ en el doc de tokens, ⊥ en
 * el SETUP. Nadie que desplegara el proyecto tenía forma de saber que había que setearla, y con el
 * default puesto **todo funcionaba igual**.
 *
 * El doc es la lista con la que alguien configura un deploy: si una variable ⊥ está ahí, ⊥ existe.
 */
const DOC_SECRETOS = join(raiz, 'docs', 'mantenimiento-tokens.md')

/** Las inyecta la plataforma en toda edge function: ⊥ hay nada que configurar. */
const LAS_PONE_SUPABASE = new Set([
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_DB_URL',
])

function variablesLeidas(): string[] {
  const nombres = new Set<string>()
  for (const nombre of funcionesEnDisco()) {
    const codigo = readFileSync(join(DIR_FUNCIONES, nombre, 'index.ts'), 'utf8')
    for (const [, variable] of codigo.matchAll(
      /Deno\s*\.\s*env\s*\.\s*get\(\s*["'`]([A-Z0-9_]+)["'`]/g
    )) {
      if (!LAS_PONE_SUPABASE.has(variable)) nombres.add(variable)
    }
  }
  return [...nombres].sort()
}

describe('Edge functions: lo que hay que configurar esta escrito', () => {
  it('cada variable de entorno propia figura en docs/mantenimiento-tokens.md', () => {
    const doc = readFileSync(DOC_SECRETOS, 'utf8')
    const sinDocumentar = variablesLeidas().filter((v) => !doc.includes(v))

    expect(
      sinDocumentar,
      `Estas variables las lee una edge function y ⊥ estan en el doc: ${sinDocumentar.join(', ')}. ` +
        `Sin doc, un deploy nuevo sale sin ellas — y las que tienen default siguen "funcionando".`
    ).toEqual([])
  })
})

/**
 * El registro está **cerrado a propósito**: las cuentas las crea un admin desde el panel.
 * 🔗 `docs/auth/login-flow.md`.
 *
 * Esto ⊥ es un test de estilo. Con una cuenta cualquiera se llega a las functions de IA, que caen
 * a la `OPENROUTER_API_KEY` **del despliegue** si el usuario ⊥ tiene la suya ∴ abrir el registro
 * ⊥ es "que entre más gente": es abrirle la billetera de IA del proyecto a cualquiera.
 *
 * ⚠️ El toggle del panel ⊥ alcanza como garantía: se puede volver a prender sin que nadie se
 * entere, y ⊥ deja rastro en el repo. Esto fija la mitad que **sí** vive en el código — que ⊥ haya
 * ningún camino propio para crear cuentas.
 */
describe('Registro cerrado: ⊥ hay forma de crear cuentas desde el código', () => {
  function archivosTs(dir: string): string[] {
    if (!existsSync(dir)) return []
    return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const ruta = join(dir, e.name)
      if (e.isDirectory()) return archivosTs(ruta)
      return /\.tsx?$/.test(e.name) ? [ruta] : []
    })
  }

  it('⊥ hay `signUp(` en `src/`', () => {
    const culpables = archivosTs(join(raiz, 'src'))
      // El glue de tests explica por qué ⊥ usa signUp; es un comentario, ⊥ una llamada.
      .filter((f) => !f.includes(join('src', 'test')))
      .filter((f) => /\.signUp\s*\(/.test(readFileSync(f, 'utf8')))

    expect(
      culpables.map((f) => f.replace(raiz, '')),
      'apareció un camino de registro en el cliente: revisá el perímetro de la API key de IA ANTES de abrirlo'
    ).toEqual([])
  })

  it('ninguna edge function crea usuarios', () => {
    // Leer usuarios existentes o emitir sesión para uno que YA existe puede ser legítimo.
    // Lo que ⊥ ! aparecer es la CREACIÓN.
    const culpables = archivosTs(DIR_FUNCIONES).filter((f) =>
      /auth\.admin\.createUser|auth\.admin\.inviteUserByEmail/.test(readFileSync(f, 'utf8'))
    )

    expect(
      culpables.map((f) => f.replace(raiz, '')),
      'una edge function crea usuarios: eso es un registro por la puerta de atrás, con service_role'
    ).toEqual([])
  })
})
