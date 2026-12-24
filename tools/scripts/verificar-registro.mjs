#!/usr/bin/env node
/**
 * verificar-registro (REG6, D15): ¿las copias de los ítems del registro que tiene esta app siguen
 * siendo lo que se instaló, o están declaradas como adaptadas?
 *
 * Se COPIA a cada app (por ejemplo a `scripts/verificar-registro.mjs`). Es autocontenido: node puro,
 * sin dependencias, sin red. La fuente es `guarnold-hub/ui-registro/tools/verificar-registro.mjs`;
 * para actualizarlo, se vuelve a copiar.
 *
 * El lock (`registro.lock.json`, en la raíz de la app):
 *
 *   {
 *     "registro": "../../guarnold-hub/ui-registro",
 *     "items": {
 *       "button": {
 *         "tag": "ui-v0.1.0",
 *         "archivos": {
 *           "src/components/ui/button.tsx": { "sha256": "…", "estado": "intacto" }
 *         }
 *       },
 *       "dialog": {
 *         "tag": "ui-v0.1.0",
 *         "archivos": {
 *           "src/components/ui/dialog.tsx": {
 *             "sha256": "…", "estado": "adaptado", "motivo": "Sin ✕: la app cierra con gesto."
 *           }
 *         }
 *       }
 *     }
 *   }
 *
 * El hash es sha256 del archivo YA INSTALADO (después de que `shadcn add` reescribe los imports con
 * los alias de la app y después del formateo de la app), con los finales de línea normalizados a LF.
 * `index.css` nunca se hashea: es de la app.
 *
 * Modos:
 *   node verificar-registro.mjs
 *       Verifica. Falla (exit 1) si un archivo falta, si cambió y está `intacto`, o si está
 *       `adaptado` sin motivo. Avisa sin fallar si el tag de un ítem es anterior al último `ui-v*`
 *       del registro (si el checkout del hub está a mano; si no, lo saltea y lo dice).
 *
 *   node verificar-registro.mjs --generar --tag ui-vX.Y.Z <ítem>…
 *       Después de `npx shadcn@<versión> add …/public/r/<ítem>.json` (y del formateo): registra en
 *       el lock los ítems pedidos y todas sus registryDependencies, con el hash actual y `intacto`.
 *       Sin ítems, regenera los que ya están en el lock (al subir de tag). Un archivo que estaba
 *       `adaptado` conserva su entrada (hash, estado y motivo) y se avisa: hay que revisar el ajuste
 *       contra el tag nuevo y, si se reaplica, volver a marcarlo con --adaptar.
 *       Sin --tag usa el último `ui-v*` del registro, con un aviso.
 *
 *   node verificar-registro.mjs --adaptar <archivo> --motivo "<por qué>"
 *       Declara una copia como adaptada (D16: el ajuste solo le sirve a esta app).
 *
 *   node verificar-registro.mjs --intacto <archivo>
 *       Vuelve a declararla intacta (por ejemplo, después de deshacer el ajuste).
 *
 * Opciones comunes: --lock <ruta> (por defecto ./registro.lock.json), --app <carpeta> (por defecto
 * el cwd), --registro <carpeta de ui-registro> (por defecto, la del lock o
 * ../../guarnold-hub/ui-registro).
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, isAbsolute, join, posix, relative, resolve, sep } from 'node:path'

const REGISTRO_POR_DEFECTO = '../../guarnold-hub/ui-registro'

/* ─────────────── Argumentos ─────────────── */

const args = process.argv.slice(2)
const consumidos = new Set()
const opcion = (nombre) => {
  const i = args.indexOf(nombre)
  if (i < 0) return undefined
  consumidos.add(i).add(i + 1)
  if (args[i + 1] === undefined || args[i + 1].startsWith('--')) salir(`${nombre} sin valor`)
  return args[i + 1]
}
const bandera = (nombre) => {
  const i = args.indexOf(nombre)
  if (i >= 0) consumidos.add(i)
  return i >= 0
}
function salir(msg, codigo = 2) {
  console.error(`✖ ${msg}`)
  process.exit(codigo)
}

const APP = resolve(opcion('--app') ?? process.cwd())
const RUTA_LOCK = resolve(APP, opcion('--lock') ?? 'registro.lock.json')
const REGISTRO_OPCION = opcion('--registro')
const TAG_OPCION = opcion('--tag')
const ADAPTAR = opcion('--adaptar')
const MOTIVO = opcion('--motivo')
const INTACTO = opcion('--intacto')
const GENERAR = bandera('--generar')
const libres = args.filter((a, i) => !consumidos.has(i))
const desconocidas = libres.filter((a) => a.startsWith('--'))
if (desconocidas.length) salir(`opción desconocida: ${desconocidas.join(' ')}`)

/* ─────────────── Utilidades ─────────────── */

const aPosix = (p) => p.split(sep).join('/')
/** Ruta relativa a la app, con barras normales (la forma en que se guarda en el lock). */
const rel = (abs) => aPosix(relative(APP, abs))

/** sha256 del contenido con los finales de línea normalizados a LF. */
function hashArchivo(ruta) {
  const texto = readFileSync(ruta, 'utf8').replace(/\r\n?/g, '\n')
  return createHash('sha256').update(texto, 'utf8').digest('hex')
}

const esIndexCss = (ruta) => basename(ruta).toLowerCase() === 'index.css'

/** JSON con comentarios y comas finales (tsconfig, components.json). */
function leerJsonc(ruta) {
  const texto = readFileSync(ruta, 'utf8')
    .replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, cadena) => cadena ?? '')
    .replace(/,(\s*[}\]])/g, '$1')
  return JSON.parse(texto)
}

function leerLock() {
  if (!existsSync(RUTA_LOCK)) return null
  try {
    return JSON.parse(readFileSync(RUTA_LOCK, 'utf8'))
  } catch (e) {
    salir(`${rel(RUTA_LOCK)} no es JSON válido: ${e.message}`)
  }
}

function escribirLock(lock) {
  const items = Object.fromEntries(
    Object.keys(lock.items)
      .sort()
      .map((k) => {
        const archivos = Object.fromEntries(
          Object.keys(lock.items[k].archivos)
            .sort()
            .map((a) => [a, lock.items[k].archivos[a]])
        )
        return [k, { ...lock.items[k], archivos }]
      })
  )
  writeFileSync(RUTA_LOCK, JSON.stringify({ ...lock, items }, null, 2) + '\n')
}

/** `ui-v1.2.3` → [1, 2, 3]; otro formato → null. */
const versionDeTag = (tag) =>
  tag
    ?.match(/^ui-v(\d+)\.(\d+)\.(\d+)$/)
    ?.slice(1)
    .map(Number) ?? null
const compararTags = (a, b) => {
  const [x, y] = [versionDeTag(a), versionDeTag(b)]
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]
  return 0
}

/**
 * El entorno sin las variables con las que git le dice a un hook en qué repo está: `git -C` no les
 * gana, así que desde un pre-commit de la app se leerían los tags de la app y no los del registro.
 */
function entornoSinRepo() {
  const delRepo = [
    'GIT_DIR',
    'GIT_WORK_TREE',
    'GIT_INDEX_FILE',
    'GIT_PREFIX',
    'GIT_COMMON_DIR',
    'GIT_OBJECT_DIRECTORY',
    'GIT_ALTERNATE_OBJECT_DIRECTORIES',
    'GIT_NAMESPACE',
  ]
  return Object.fromEntries(Object.entries(process.env).filter(([k]) => !delRepo.includes(k)))
}

/** Último tag `ui-vX.Y.Z` del checkout del registro, o null si no se puede saber. */
function ultimoTag(dirRegistro) {
  if (!existsSync(dirRegistro)) return null
  try {
    const salida = execFileSync('git', ['-C', dirRegistro, 'tag', '--list', 'ui-v*'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      env: entornoSinRepo(),
    })
    const tags = salida.split(/\r?\n/).filter((t) => versionDeTag(t))
    return tags.sort(compararTags).at(-1) ?? null
  } catch {
    return null
  }
}

/* ─────────────── Rutas de instalación (components.json) ─────────────── */

/** Alias de import → carpeta de la app, con los `paths` del tsconfig (por defecto `@/` → `src/`). */
function resolvedorDeAlias() {
  const mapas = []
  for (const nombre of ['tsconfig.json', 'tsconfig.app.json', 'jsconfig.json']) {
    const ruta = join(APP, nombre)
    if (!existsSync(ruta)) continue
    try {
      const conf = leerJsonc(ruta)
      const base = conf.compilerOptions?.baseUrl ?? '.'
      for (const [patron, destinos] of Object.entries(conf.compilerOptions?.paths ?? {})) {
        if (!patron.endsWith('/*') || !destinos?.[0]?.endsWith('/*')) continue
        mapas.push([patron.slice(0, -1), posix.join(base, destinos[0].slice(0, -1)) + '/'])
      }
    } catch {
      // Un tsconfig que no se puede leer no impide seguir con el default.
    }
  }
  if (!mapas.some(([p]) => p === '@/')) mapas.push(['@/', 'src/'])
  return (alias) => {
    const [prefijo, destino] = mapas.find(([p]) => alias.startsWith(p)) ?? []
    return prefijo === undefined ? alias : posix.normalize(destino + alias.slice(prefijo.length))
  }
}

function rutaEnLaApp(archivo, aliases, resolverAlias) {
  if (archivo.target) return posix.normalize(archivo.target.replace(/^~\//, ''))
  const nombre = posix.basename(archivo.path)
  const carpeta = {
    'registry:ui': aliases.ui ?? `${aliases.components}/ui`,
    'registry:component': aliases.components,
    'registry:block': aliases.components,
    'registry:lib': aliases.lib,
    'registry:hook': aliases.hooks,
  }[archivo.type]
  if (!carpeta) salir(`${archivo.path}: tipo ${archivo.type} sin target, no sé dónde se instala`)
  return posix.join(resolverAlias(carpeta), nombre)
}

/* ─────────────── Modos ─────────────── */

function dirRegistro(lock) {
  return resolve(APP, REGISTRO_OPCION ?? lock?.registro ?? REGISTRO_POR_DEFECTO)
}

function generar() {
  const lock = leerLock() ?? { registro: REGISTRO_OPCION ?? REGISTRO_POR_DEFECTO, items: {} }
  if (REGISTRO_OPCION) lock.registro = REGISTRO_OPCION
  const registro = dirRegistro(lock)
  const dirR = join(registro, 'public', 'r')
  if (!existsSync(dirR)) salir(`no encuentro ${dirR}: pasá --registro <carpeta de ui-registro>`)

  let tag = TAG_OPCION
  if (tag && !versionDeTag(tag)) salir(`--tag ${tag}: tiene que ser ui-vX.Y.Z`)
  if (!tag) {
    tag = ultimoTag(registro)
    if (!tag) salir('sin --tag y no encuentro tags ui-v* en el registro')
    console.warn(
      `⚠ Sin --tag: uso el último del registro, ${tag}. Comprobá que es el que instalaste.`
    )
  }

  const rutaComponents = join(APP, 'components.json')
  if (!existsSync(rutaComponents)) salir(`no hay components.json en ${APP}`)
  const aliases = leerJsonc(rutaComponents).aliases ?? {}
  if (aliases.utils && aliases.lib && aliases.utils !== `${aliases.lib}/utils`) {
    salir(
      `components.json: el alias utils tiene que ser «${aliases.lib}/utils» (es «${aliases.utils}»)`
    )
  }
  const resolverAlias = resolvedorDeAlias()

  // Ítems pedidos y, recursivamente, sus registryDependencies (que `add` también instala).
  const pedidos = libres.length ? libres : Object.keys(lock.items)
  if (!pedidos.length) salir('--generar sin ítems y con el lock vacío: nombrá los ítems instalados')
  const vistos = new Set()
  const pendientes = [...pedidos]
  const avisos = []
  while (pendientes.length) {
    const nombre = pendientes.shift().replace(/\.json$/, '')
    if (vistos.has(nombre)) continue
    vistos.add(nombre)
    const rutaItem = join(dirR, `${nombre}.json`)
    if (!existsSync(rutaItem)) salir(`el registro no tiene el ítem «${nombre}» (${rutaItem})`)
    const item = JSON.parse(readFileSync(rutaItem, 'utf8'))
    for (const dep of item.registryDependencies ?? []) {
      // Solo dependencias del propio registro (rutas a …/public/r/<ítem>.json).
      if (/\.json$/.test(dep) && !/^[a-z]+:/.test(dep)) pendientes.push(posix.basename(dep))
      else avisos.push(`${nombre}: registryDependency externa «${dep}» no entra al lock`)
    }
    const anterior = lock.items[nombre]?.archivos ?? {}
    const archivos = {}
    for (const archivo of item.files ?? []) {
      const ruta = rutaEnLaApp(archivo, aliases, resolverAlias)
      if (esIndexCss(ruta)) continue
      const abs = join(APP, ruta)
      if (!existsSync(abs)) salir(`${nombre}: no está instalado ${ruta} (¿corriste el add?)`)
      const previo = anterior[ruta]
      if (previo?.estado === 'adaptado') {
        archivos[ruta] = previo
        avisos.push(
          `${ruta} estaba adaptado («${previo.motivo}»): se conserva. Revisá el ajuste contra ${tag} y, si lo reaplicás, volvé a marcarlo con --adaptar`
        )
      } else {
        archivos[ruta] = { sha256: hashArchivo(abs), estado: 'intacto' }
      }
    }
    lock.items[nombre] = { tag, archivos }
  }
  escribirLock(lock)
  for (const a of avisos) console.warn(`⚠ ${a}`)
  const nArchivos = [...vistos].reduce((n, k) => n + Object.keys(lock.items[k].archivos).length, 0)
  console.log(
    `✔ ${rel(RUTA_LOCK)}: ${vistos.size} ítem(s) en ${tag} (${nArchivos} archivo(s)): ${[...vistos].sort().join(', ')}`
  )
}

function marcar(archivo, estado) {
  const lock = leerLock() ?? salir(`no existe ${rel(RUTA_LOCK)}: generalo con --generar`)
  const ruta = rel(isAbsolute(archivo) ? archivo : resolve(process.cwd(), archivo))
  const entrada = Object.values(lock.items).find((i) => i.archivos[ruta])?.archivos[ruta]
  if (!entrada) salir(`${ruta} no está en el lock`)
  if (estado === 'adaptado') {
    if (!MOTIVO?.trim()) salir('--adaptar necesita --motivo "<por qué el ajuste solo sirve acá>"')
    entrada.estado = 'adaptado'
    entrada.motivo = MOTIVO.trim()
  } else {
    entrada.estado = 'intacto'
    delete entrada.motivo
  }
  escribirLock(lock)
  console.log(`✔ ${ruta}: ${estado}${estado === 'adaptado' ? ` («${entrada.motivo}»)` : ''}`)
}

function verificar() {
  const lock = leerLock()
  if (!lock) salir(`no existe ${rel(RUTA_LOCK)}: generalo con --generar`, 1)
  const errores = []
  const avisos = []
  let nArchivos = 0
  let nAdaptados = 0
  for (const [nombre, item] of Object.entries(lock.items ?? {})) {
    if (!versionDeTag(item.tag)) errores.push(`${nombre}: tag «${item.tag}» no es ui-vX.Y.Z`)
    for (const [ruta, entrada] of Object.entries(item.archivos ?? {})) {
      nArchivos++
      if (esIndexCss(ruta)) {
        errores.push(`${ruta}: index.css es de la app, no va en el lock`)
        continue
      }
      const abs = join(APP, ruta)
      if (!existsSync(abs)) {
        errores.push(`${ruta} (${nombre}): no existe`)
        continue
      }
      const igual = hashArchivo(abs) === entrada.sha256
      if (entrada.estado === 'intacto') {
        if (!igual)
          errores.push(
            `${ruta} (${nombre}): cambió y está declarado intacto. Si el cambio sirve a más de una app, va al registro (D16); si solo sirve acá: --adaptar ${ruta} --motivo "…"`
          )
      } else if (entrada.estado === 'adaptado') {
        nAdaptados++
        if (!entrada.motivo?.trim()) errores.push(`${ruta} (${nombre}): adaptado sin motivo`)
        if (igual) avisos.push(`${ruta} (${nombre}): declarado adaptado pero igual a lo instalado`)
      } else {
        errores.push(`${ruta} (${nombre}): estado «${entrada.estado}» (intacto | adaptado)`)
      }
    }
  }

  const registro = dirRegistro(lock)
  const ultimo = ultimoTag(registro)
  if (!ultimo) {
    avisos.push(
      `no pude leer los tags del registro en ${aPosix(relative(APP, registro)) || registro}: salteo el aviso de tag atrasado`
    )
  } else {
    for (const [nombre, item] of Object.entries(lock.items ?? {})) {
      if (versionDeTag(item.tag) && compararTags(item.tag, ultimo) < 0)
        avisos.push(`${nombre}: instalado en ${item.tag}, el registro ya va por ${ultimo}`)
    }
  }

  for (const a of avisos) console.warn(`⚠ ${a}`)
  if (errores.length) {
    console.error(`✖ verificar-registro: ${errores.length} problema(s)\n  ` + errores.join('\n  '))
    process.exit(1)
  }
  console.log(
    `✔ verificar-registro: ${Object.keys(lock.items ?? {}).length} ítem(s), ${nArchivos} archivo(s), ${nAdaptados} adaptado(s)`
  )
}

if ([GENERAR, ADAPTAR !== undefined, INTACTO !== undefined].filter(Boolean).length > 1)
  salir('usá un solo modo: --generar, --adaptar o --intacto')
if (GENERAR) generar()
else if (ADAPTAR !== undefined) marcar(ADAPTAR, 'adaptado')
else if (INTACTO !== undefined) marcar(INTACTO, 'intacto')
else {
  if (libres.length) salir(`argumentos de más: ${libres.join(' ')} (¿faltó --generar?)`)
  verificar()
}
