#!/usr/bin/env node
/**
 * auditar-mcp.mjs — compara lo que el servidor MCP EXPONE contra lo que la
 * allowlist PERMITE, y contra los grupos de features que el paquete OFRECE.
 *
 * ! Existe porque este desfasaje NO da error. Una tool que falta en la allowlist
 *   solo pide permiso, y eso se lee como friccion normal — no como configuracion
 *   incompleta. Medido: `list_tables` (LA tool para "que columnas tiene esta
 *   tabla") estaba permitida en prod y NO en dev durante meses. El agente caia en
 *   leer `supabase/migrations/*.sql` para responder, que es la fuente equivocada.
 *   El camino correcto tiene que ser el de MENOS friccion, o gana el incorrecto.
 *
 * ! Tambien avisa de GRUPOS de features apagados. El server ⊥ activa `storage` por
 *   defecto ∴ 3 tools (`list_storage_buckets`, `get_storage_config`,
 *   `update_storage_config`) ⊥ existen salvo que se pase `--features`. Preguntarle
 *   `tools/list` al server responde "que tengo", ⊥ "que existe".
 *
 * ! Levanta el wrapper DIRECTO, sin el launcher de secretos que use el repo. Si los
 *   secretos ⊥ estan en el entorno (p.ej. viven en Infisical y los inyecta
 *   `run-with-secrets.mjs`), el server ⊥ arranca y el informe lo dice en vez de mentir.
 *   En ese caso, correlo con el mismo launcher:
 *     node tools/scripts/run-with-secrets.mjs node tools/scripts/auditar-mcp.mjs
 *
 * Uso (desde la raiz del repo):
 *   node tools/scripts/auditar-mcp.mjs
 *   node tools/scripts/auditar-mcp.mjs --json
 *
 * Sale con codigo 1 si hay tools de LECTURA expuestas que ⊥ estan ni en `allow` ni en `ask`. Las de `ask`
 * piden confirmacion a proposito (`execute_sql` de produccion): se listan, ⊥ fallan.
 */

import { spawn } from 'child_process'
import { readFileSync, existsSync } from 'fs'
import { join } from 'path'

const RAIZ = process.cwd()
const JSON_OUT = process.argv.includes('--json')

// Grupos que el server oficial ofrece vs los que activa por DEFECTO.
// Verificado leyendo el bundle de @supabase/mcp-server-supabase@0.10.0.
const GRUPOS_TODOS = [
  'docs',
  'account',
  'database',
  'debugging',
  'development',
  'functions',
  'branching',
  'storage',
]
const GRUPOS_DEFECTO = [
  'docs',
  'account',
  'database',
  'debugging',
  'development',
  'functions',
  'branching',
]
const GRUPOS_APAGADOS = GRUPOS_TODOS.filter((g) => !GRUPOS_DEFECTO.includes(g))

// Tools de ESCRITURA: es correcto que pidan permiso. El resto, si esta expuesta, deberia
// estar permitida — si no, el agente busca el atajo.
const ESCRITURA = new Set([
  'apply_migration',
  'deploy_edge_function',
  'create_branch',
  'delete_branch',
  'merge_branch',
  'reset_branch',
  'rebase_branch',
  'create_project',
  'pause_project',
  'restore_project',
  'delete_project',
  'update_storage_config',
  'update_postgrest_config',
])
// Desde 2026-12-13 el unico modo es `--mode=prod` (solo lectura): ⊥ hay escritura esperada.
// El modo dev del wrapper esta retirado (⊥ existen proyectos de desarrollo en la nube).

function toolsDe(args, cwd) {
  return new Promise((resolve) => {
    const p = spawn('node', ['tools/mcp/supabase/supabase-mcp-wrapper.cjs', ...args], {
      cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    let buf = ''
    let err = ''
    let listo = false
    const corte = setTimeout(() => {
      p.kill()
      if (!listo) {
        listo = true
        resolve(null)
      }
    }, 90000)
    p.stderr.on('data', (d) => (err += d))
    // ! Sin esto se espera el corte entero aunque el hijo ya haya muerto. El wrapper aborta
    //   en ~120ms cuando falta el token o el ref ∴ eran 90s de espera por server para no
    //   imprimir nada. El motivo real esta en su stderr: se devuelve para poder mostrarlo.
    p.on('exit', (code) => {
      if (listo) return
      listo = true
      clearTimeout(corte)
      // La línea del ❌ Y las que la siguen con sangría: el wrapper pone el MOTIVO en la línea de
      // abajo («❌ Error de validación:» / «  Token inválido o expirado»). Tomando solo la del ❌
      // se mostraba el título sin el motivo — medido en el segundo repo que lo instaló.
      const motivo =
        (err.match(/❌[^\n]*(?:\r?\n[ \t]+\S[^\n]*)*/) || [])[0]?.replace(/\s*\r?\n\s*/g, ' ') ||
        `salio con codigo ${code}`
      resolve({ error: motivo.trim() })
    })
    p.stdout.on('data', (d) => {
      buf += d
      for (const linea of buf.split('\n')) {
        if (!linea.trim()) continue
        try {
          const m = JSON.parse(linea)
          if (m.result && Array.isArray(m.result.tools)) {
            listo = true
            clearTimeout(corte)
            p.kill()
            resolve(m.result.tools.map((t) => t.name).sort())
            return
          }
        } catch (e) {
          /* linea no-JSON del server: se ignora */
        }
      }
    })
    // El wrapper valida la conexion antes de arrancar el server hijo ∴ hay que esperarlo.
    setTimeout(
      () =>
        p.stdin.write(
          JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'initialize',
            params: {
              protocolVersion: '2024-11-05',
              capabilities: {},
              clientInfo: { name: 'auditar-mcp', version: '1' },
            },
          }) + '\n'
        ),
      4000
    )
    setTimeout(
      () =>
        p.stdin.write(
          JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }) + '\n'
        ),
      8000
    )
  })
}

const setPath = join(RAIZ, '.claude', 'settings.json')
if (!existsSync(setPath)) {
  console.error('✖ No hay .claude/settings.json. Corré esto desde la raíz del repo.')
  process.exit(1)
}
const { allow = [], ask = [] } = JSON.parse(readFileSync(setPath, 'utf8')).permissions ?? {}
// ! Los nombres de los servers se LEEN del .mcp.json, ⊥ se asumen. Hardcodear
//   un nombre fijo hace que en un repo que los llame distinto TODA la allowlist se reporte como faltante: un informe
//   lleno de falsos positivos, que es peor que no tener informe.
const mcpPath = join(RAIZ, '.mcp.json')
const mcpCfg = existsSync(mcpPath)
  ? (JSON.parse(readFileSync(mcpPath, 'utf8')).mcpServers ?? {})
  : {}
const esteWrapper = (c) => JSON.stringify(c.args ?? []).includes('supabase-mcp-wrapper.cjs')
const servidores = Object.entries(mcpCfg)
  .filter(([, c]) => esteWrapper(c))
  .map(([nombre, c]) => ({
    nombre,
    args: JSON.stringify(c.args ?? []).includes('--mode=prod') ? ['--mode=prod'] : [],
    esProd: JSON.stringify(c.args ?? []).includes('--mode=prod'),
  }))

if (!servidores.length) {
  console.error('✖ .mcp.json ⊥ registra ningún server que use supabase-mcp-wrapper.cjs.')
  process.exit(1)
}

const permitida = (srv, t) => allow.includes(`mcp__${srv}__${t}`)
const conConfirmacion = (srv, t) => ask.includes(`mcp__${srv}__${t}`)

const reporte = { grupos_apagados: GRUPOS_APAGADOS, servidores: {} }
let faltanLecturas = 0

/**
 * 🔴 Servidores que ⊥ se pudieron consultar.
 *
 * Sin esto el script salía con **código 0 tras auditar CERO tools**: `faltanLecturas` solo crece
 * si logró hablar con el server, y los dos `continue` de abajo lo dejaban en 0. Sin credenciales
 * en el entorno —que es el caso normal en este repo, porque viven en Infisical— el informe decía
 * "❌ No se encontró el token" y **terminaba con éxito**.
 *
 * Ese es el bug que este script existe para cazar, adentro del script: un desfasaje que ⊥ da
 * error se lee como que ⊥ hay desfasaje. En CI, exit 0 = "auditoría pasó".
 */
let sinAuditar = 0

for (const s of servidores) {
  const tools = await toolsDe(s.args, RAIZ)
  if (!tools) {
    reporte.servidores[s.nombre] = { error: 'no respondió en 90s (¿el server quedó colgado?)' }
    sinAuditar++
    continue
  }
  if (!Array.isArray(tools)) {
    reporte.servidores[s.nombre] = { error: tools.error }
    sinAuditar++
    continue
  }
  const sinPermiso = tools.filter((t) => !permitida(s.nombre, t))
  const lecturaConConfirmacion = sinPermiso.filter(
    (t) => !ESCRITURA.has(t) && conConfirmacion(s.nombre, t)
  )
  const lecturaSinPermiso = sinPermiso.filter(
    (t) => !ESCRITURA.has(t) && !conConfirmacion(s.nombre, t)
  )
  const escrituraSinPermiso = sinPermiso.filter((t) => ESCRITURA.has(t))
  const permitidasQueNoExisten = [...allow, ...ask]
    .filter((a) => a.startsWith(`mcp__${s.nombre}__`))
    .map((a) => a.split('__').pop())
    .filter((t) => !tools.includes(t))

  faltanLecturas += lecturaSinPermiso.length
  reporte.servidores[s.nombre] = {
    expone: tools.length,
    lectura_sin_permitir: lecturaSinPermiso,
    lectura_con_confirmacion: lecturaConConfirmacion,
    escritura_sin_permitir: escrituraSinPermiso,
    permitidas_inexistentes: permitidasQueNoExisten,
  }
}

if (JSON_OUT) {
  console.log(JSON.stringify(reporte, null, 2))
} else {
  console.log(`\n=== Auditoría MCP — ${RAIZ}\n`)
  for (const [nombre, r] of Object.entries(reporte.servidores)) {
    console.log(`  ${nombre}`)
    if (r.error) {
      console.log(`    ⚠ ${r.error}\n`)
      continue
    }
    console.log(`    expone ${r.expone} tools`)
    if (r.lectura_sin_permitir.length) {
      console.log(
        `    ✖ LECTURA expuesta y SIN permitir (pide permiso cada vez → el agente busca el atajo):`
      )
      r.lectura_sin_permitir.forEach((t) => console.log(`        ${t}`))
    } else console.log(`    ✓ toda la lectura expuesta está en allow o en ask`)
    if (r.lectura_con_confirmacion.length) {
      console.log(
        `    · lectura que pide confirmación a propósito (ask): ${r.lectura_con_confirmacion.join(', ')}`
      )
    }
    if (r.escritura_sin_permitir.length) {
      console.log(
        `    · escritura sin permitir (CORRECTO, debe pedir permiso): ${r.escritura_sin_permitir.join(', ')}`
      )
    }
    if (r.permitidas_inexistentes.length) {
      console.log(
        `    ⚠ permitidas pero el server ⊥ las expone (permiso muerto): ${r.permitidas_inexistentes.join(', ')}`
      )
    }
    console.log('')
  }
  if (GRUPOS_APAGADOS.length) {
    console.log(`  Grupos de features APAGADOS por defecto: ${GRUPOS_APAGADOS.join(', ')}`)
    console.log(
      `    → 'storage' agrega list_storage_buckets, get_storage_config, update_storage_config.`
    )
    console.log(
      `      Activar SOLO si el repo usa Supabase Storage: --features=${GRUPOS_TODOS.join(',')}`
    )
    console.log(`      (update_storage_config es de ESCRITURA: dejarla sin permitir.)\n`)
  }
}

if (sinAuditar > 0 && !JSON_OUT) {
  console.error(
    `  ⚠️ ${sinAuditar} de ${servidores.length} servidor(es) ⊥ se pudieron consultar ∴ esto ⊥ auditó\n` +
      `     su superficie de permisos. ⊥ es "todo bien": es que ⊥ se miró.\n` +
      `     Si los secretos viven en Infisical, corré:\n` +
      `       node tools/scripts/run-with-secrets.mjs node tools/scripts/auditar-mcp.mjs\n`
  )
}

// Un server que ⊥ respondió ! contar como fallo: ver el comentario de `sinAuditar`.
process.exit(faltanLecturas > 0 || sinAuditar > 0 ? 1 : 0)
