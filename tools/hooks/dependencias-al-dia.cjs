#!/usr/bin/env node
/**
 * Hook PreToolUse (Bash y PowerShell): cuando el agente esta por correr tests, tipos, lint o build,
 * compara lo instalado en `node_modules` con `package-lock.json` y avisa si no coincide.
 *
 * Por que: con dependencias viejas fallan tests y tipos que estan bien, y el agente persigue errores que
 * no existen. Medido el 2026-12-23: 33 tests rojos en un repo y otros 3 repos con React 18 en vez de 19.
 *
 * Avisa, no bloquea: instalar borra y rehace `node_modules`, y puede haber otra sesion usandola.
 * Sin red y sin npm: lee dos archivos. Si algo no se puede leer, no opina. No depende de otro archivo, para
 * poder copiarlo suelto a un repo que no tiene los demas hooks.
 */
'use strict'

const fs = require('node:fs')
const path = require('node:path')

const RE_VERIFICA =
  /\b(vitest|jest|tsc|typecheck|eslint|playwright)\b|\bvite\s+build\b|\bnpm\s([^;&|\n]*\s)?(test|lint|build|dev|verificar)\b/
/** El propio comando ya instala: el aviso llegaria tarde. */
const RE_INSTALA = /\bnpm\s([^;&|\n]*\s)?(ci|i|install)\b/

/** `/d/repos/x` o `/mnt/d/repos/x` (Git Bash, WSL) a `D:/repos/x`, solo en Windows. */
function rutaNativa(ruta, plataforma = process.platform) {
  if (plataforma !== 'win32') return ruta
  const m = /^\/(?:mnt\/)?([a-zA-Z])(\/.*)?$/.exec(ruta)
  return m ? `${m[1].toUpperCase()}:${m[2] || '/'}` : ruta
}

/** Carpetas donde el comando corre algo: la actual, los `cd` encadenados y los `--prefix`. */
function carpetasDelComando(comando, cwd) {
  const carpetas = []
  let actual = cwd
  for (const segmento of String(comando).split(/&&|\|\||;|\||\r?\n/)) {
    const cd = /^[\s({]*(?:cd|pushd|Set-Location)\s+(?:"([^"]+)"|'([^']+)'|([^\s)]+))/.exec(
      segmento
    )
    if (cd) {
      actual = path.resolve(actual, rutaNativa(cd[1] || cd[2] || cd[3]))
      continue
    }
    if (!RE_VERIFICA.test(segmento)) continue
    const prefijo = /\s(?:--prefix|-C)[\s=]+(?:"([^"]+)"|'([^']+)'|(\S+))/.exec(segmento)
    carpetas.push(
      prefijo ? path.resolve(actual, rutaNativa(prefijo[1] || prefijo[2] || prefijo[3])) : actual
    )
  }
  return [...new Set(carpetas)]
}

/** Sube hasta la carpeta con `package-lock.json`, sin salir del repo. */
function carpetaDelLock(desde) {
  let dir = desde
  for (;;) {
    if (fs.existsSync(path.join(dir, 'package-lock.json'))) return dir
    const padre = path.dirname(dir)
    if (fs.existsSync(path.join(dir, '.git')) || padre === dir) return null
    dir = padre
  }
}

function leerPaquetes(archivo) {
  try {
    return JSON.parse(fs.readFileSync(archivo, 'utf8')).packages || null
  } catch {
    return null
  }
}

/**
 * Compara el lock con `node_modules/.package-lock.json`, donde npm anota lo que instalo de verdad.
 * Solo opina si hay una dependencia DIRECTA distinta: un parche interno atrasado casi nunca explica una falla,
 * y un aviso que salta siempre se deja de leer.
 * Devuelve null si coincide o no se puede saber; si no, { total, distintas: [{ nombre, hay, pide }], enlace }.
 */
function comparar(dir) {
  const pedidos = leerPaquetes(path.join(dir, 'package-lock.json'))
  if (!pedidos) return null
  const modulos = path.join(dir, 'node_modules')
  const claves = Object.keys(pedidos).filter((k) => k.includes('node_modules/') && !pedidos[k].link)
  if (!claves.length) return null
  if (!fs.existsSync(modulos))
    return { total: claves.length, sinInstalar: true, distintas: [], enlace: null }

  const instalados = leerPaquetes(path.join(modulos, '.package-lock.json'))
  if (!instalados) return null
  const distintas = []
  for (const k of claves) {
    const pide = pedidos[k].version
    const hay = instalados[k] && instalados[k].version
    // Los opcionales de otra plataforma no se instalan: que falten es normal.
    if (
      hay === pide ||
      (!hay && (pedidos[k].optional || pedidos[k].devOptional || pedidos[k].peer))
    )
      continue
    distintas.push({
      nombre: k.slice(k.lastIndexOf('node_modules/') + 13),
      clave: k,
      hay: hay || null,
      pide,
    })
  }
  const raiz = pedidos[''] || {}
  const directas = new Set(Object.keys({ ...raiz.dependencies, ...raiz.devDependencies }))
  const esDirecta = (d) => directas.has(d.nombre) && d.clave === `node_modules/${d.nombre}`
  if (!distintas.some(esDirecta)) return null
  distintas.sort((a, b) => esDirecta(b) - esDirecta(a))
  const real = fs.realpathSync(modulos)
  const enlace = fs.lstatSync(modulos).isSymbolicLink() ? real : null
  return { total: claves.length, distintas, enlace }
}

function mensaje(dir, r) {
  if (r.sinInstalar)
    return `[DEPENDENCIAS] ${dir} no tiene node_modules. Corre \`npm ci\` ahi antes de verificar.`
  const muestra = r.distintas
    .slice(0, 5)
    .map((d) => `${d.nombre} ${d.hay || 'falta'} -> ${d.pide}`)
    .join(', ')
  const comoSeArregla = r.enlace
    ? `node_modules es un enlace a ${r.enlace}: NO corras \`npm ci\` aca, porque borra las dependencias de ese otro checkout. Instala alla, o reemplaza el enlace por una instalacion propia.`
    : 'Corre `npm ci` en esa carpeta y repeti la verificacion. Antes fijate que ningun dev server ni otra sesion la este usando: borra y rehace node_modules.'
  return (
    `[DEPENDENCIAS] En ${dir}, ${r.distintas.length} de ${r.total} paquetes instalados no coinciden con package-lock.json ` +
    `(${muestra}${r.distintas.length > 5 ? ', ...' : ''}). Las fallas de tests, tipos o build pueden ser falsas. ${comoSeArregla}`
  )
}

/** Texto del aviso para un comando, o null si no hay nada que decir. */
function avisar(comando, cwd) {
  if (typeof comando !== 'string' || !RE_VERIFICA.test(comando) || RE_INSTALA.test(comando))
    return null
  const dirs = new Set(carpetasDelComando(comando, cwd).map(carpetaDelLock).filter(Boolean))
  const avisos = []
  for (const dir of dirs) {
    const r = comparar(dir)
    if (r) avisos.push(mensaje(dir, r))
  }
  return avisos.length ? avisos.join('\n') : null
}

function main() {
  let texto = null
  try {
    const entrada = JSON.parse(fs.readFileSync(0, 'utf8'))
    texto = avisar(entrada.tool_input && entrada.tool_input.command, entrada.cwd || process.cwd())
  } catch {
    return
  }
  if (!texto) return
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: texto },
    }) + '\n'
  )
}

if (require.main === module) main()
module.exports = { avisar, comparar, carpetasDelComando, carpetaDelLock, rutaNativa }
