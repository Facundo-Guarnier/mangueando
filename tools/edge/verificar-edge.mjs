#!/usr/bin/env node
/**
 * Chequeo de tipos de las edge functions, que ⊥ lo hace nadie más.
 *
 * ## Por qué hace falta un script aparte
 *
 * `tsc` del repo ⊥ las mira: corren en **Deno**, importan por URL (`https://esm.sh/...`) y usan
 * `Deno.env` ∴ están fuera de `tsconfig`. El resultado es que las 6 funciones —el código que corre
 * con `service_role`, o sea con más permisos que cualquier otra parte del sistema— eran lo único
 * del repo sin ninguna verificación estática.
 *
 * ## ⊥ hace falta instalar Deno
 *
 * El pendiente decía "trabado: falta instalar Deno". `npx deno@2` lo baja y lo corre sin instalar
 * nada en la máquina ∴ el bloqueo ⊥ era real. Medido el 2026-08-28: la primera corrida encontró
 * **32 errores** en 3 de las 6 funciones, incluido un renombre de columna que quedó a medias
 * desde mayo.
 *
 * > Vale la pena separarlo: "⊥ está la herramienta" y "⊥ se puede correr la herramienta" son cosas
 * > distintas, y solo la segunda es un bloqueo. La primera hay que ir a probarla.
 *
 * Uso: `npm run verificar:edge`
 */
import { execFileSync } from 'node:child_process'
import { readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const RAIZ = join(process.cwd(), 'supabase', 'functions')

if (!existsSync(RAIZ)) {
  console.error('✖ ⊥ existe supabase/functions/')
  process.exit(1)
}

const funciones = readdirSync(RAIZ, { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith('_'))
  .map((d) => join('supabase', 'functions', d.name, 'index.ts'))
  .filter(existsSync)

if (funciones.length === 0) {
  console.error('✖ ⊥ encontré ninguna function: el layout cambió y este chequeo mide el aire.')
  process.exit(1)
}

// Con el `package.json` a la vista, Deno busca los `npm:` de los imports en NUESTRO `node_modules`, donde
// ⊥ están, y fallan todas antes de mirar un tipo. En el server ⊥ hay package.json.
const ENTORNO = { ...process.env, DENO_NO_PACKAGE_JSON: '1' }

const fallaron = []
for (const fn of funciones) {
  process.stdout.write(`  · ${fn} … `)
  try {
    // `deno@2` y ⊥ `deno@latest`: un major nuevo cambia reglas de chequeo y pondría el CI en rojo
    // por una actualización de la herramienta, ⊥ por un cambio del código.
    // `--no-lock`: sin esto Deno escribe un `deno.lock` en la raiz del repo. Un lock seria util
    // para fijar versiones, pero acá el efecto es el contrario del buscado: al cambiar un import,
    // el chequeo falla con un error de LOCK en vez del error de tipos, y manda a buscar al lugar
    // equivocado. El pinning de verdad va en las URLs de los imports, ⊥ en un archivo que aparece
    // solo como efecto de correr el verificador.
    execFileSync('npx', ['--yes', 'deno@2', 'check', '--no-lock', fn], {
      stdio: ['ignore', 'ignore', 'pipe'],
      shell: process.platform === 'win32',
      env: ENTORNO,
    })
    console.log('ok')
  } catch (e) {
    // ⚠️ ! sacar los codigos ANSI ANTES de contar. Sin esto, la salida real empieza con
    // `\x1b[0m\x1b[1mTS2345` y el `^TS\d+` ⊥ matchea nunca: el script decia "✖ 0 error(es)" —
    // fallaba bien por el exit code, y **mentia el numero**. Es la misma forma de falso verde
    // que un regex con un byte invisible adentro.
    const salida = String(e.stderr ?? '').replace(/\x1b\[[0-9;]*m/g, '')
    const errores = (salida.match(/^TS\d+ \[ERROR\]/gm) ?? []).length
    console.log(`✖ ${errores} error(es)`)
    fallaron.push({ fn, errores, salida })
  }
}

if (fallaron.length > 0) {
  console.error('\n✖ Type check de edge functions FALLÓ\n')
  for (const f of fallaron) {
    console.error(`── ${f.fn} (${f.errores}) ──`)
    console.error(
      f.salida
        .split('\n')
        .filter((l) => /^TS\d+ \[ERROR\]|^\s+at /.test(l))
        .join('\n')
    )
  }
  process.exit(1)
}

console.log(`\n✓ Edge functions OK — ${funciones.length} chequeadas con Deno.`)
