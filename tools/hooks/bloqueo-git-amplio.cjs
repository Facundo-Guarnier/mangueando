#!/usr/bin/env node
/**
 * Hook PreToolUse (matcher Bash|PowerShell): bloquea `git add -A`, `git add .`, `git add --all`
 * `git add ..`, `git add -u` sin rutas y `git commit -a` / `-am` / `--all`. Tambien `--no-verify` en commit y push,
 * y el push forzado, en cualquier posicion (las reglas `deny` de settings.json solo miran el principio del comando).
 *
 * Por que: en el mismo repo trabajan varios agentes a la vez. Un `git add -A` se lleva
 * cambios que no son tuyos. Lo correcto es nombrar archivos (pathspec).
 *
 * Multiplataforma: Node puro, sin bash ni python. Bloquea con exit 2 + mensaje en stderr.
 * Es una red de seguridad, no un parser de shell completo: cubre los casos del flujo normal.
 */
'use strict'

const { leerEntrada } = require('./entrada-hook.cjs')

/**
 * Separa un comando en segmentos simples (por &&, ||, ;, | y saltos de linea).
 * Antes une las lineas cortadas: con `\` en Bash y con el acento grave en PowerShell. En PowerShell una
 * barra al final de linea es parte de una ruta (`cd C:\repo\`): unirla esconderia el `git add` de abajo.
 */
function segmentos(comando, herramienta) {
  return String(comando)
    .replace(herramienta === 'PowerShell' ? /`\r?\n/g : /\\\r?\n/g, ' ')
    .split(/&&|\|\||;|\||\r?\n/)
    // `GIT_TRACE=1 git ...`: las variables de adelante no cambian que se ejecuta.
    .map((s) => s.replace(/^([\s({]*)(?:[A-Za-z_]\w*=(?:"[^"]*"|'[^']*'|\S*)\s+)+/, '$1'))
}

/** Tokeniza respetando comillas simples y dobles. */
function tokens(segmento) {
  const salida = []
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g
  let m
  while ((m = re.exec(segmento))) {
    salida.push(m[1] ?? m[2] ?? m[3])
  }
  return salida
}

/** Devuelve { sub, args } si el segmento es un `git <sub> ...`; si no, null. */
function subcomandoGit(crudos) {
  // `& git`, `& "C:\...\git.exe"`, `(git add .)`, `{ git add . }`: se quita lo que rodea al comando.
  const toks = crudos.map((t) => t.replace(/[)}]+$/, '')).filter(Boolean)
  // `if ($?) {git add .}`, `try { ... }`, `foreach (...) { ... }`: el comando empieza despues de la llave.
  const llave = toks.findIndex((t) => t.includes('{'))
  if (/^(if|elseif|else|foreach|for|while|try|catch|finally)\b/i.test(toks[0]) && llave !== -1) {
    const resto = toks[llave].slice(toks[llave].indexOf('{') + 1)
    toks.splice(0, llave + 1, ...(resto ? [resto] : []))
  }
  // `& git`, `{ git`, y en Bash `then git` / `do git` / `else git`.
  while (toks.length && /^([&({]+|then|do|else)$/.test(toks[0])) toks.shift()
  if (!toks.length) return null
  const programa = toks[0].replace(/^[&({]+/, '').split(/[\\/]/).pop()
  if (!/^git(\.exe)?$/i.test(programa)) return null
  let i = 1
  while (i < toks.length && toks[i].startsWith('-')) {
    // Opciones globales con valor: -C <ruta>, -c <clave=valor>
    i += toks[i] === '-C' || toks[i] === '-c' ? 2 : 1
  }
  if (i >= toks.length) return null
  return { sub: toks[i], args: toks.slice(i + 1) }
}

/** Flags cortos agrupados que contienen la letra `letra` (ej. -A, -vA, -am). */
function tieneFlagCorto(args, letra) {
  const re = new RegExp(`^-[a-zA-Z]*${letra}[a-zA-Z]*$`)
  return args.some((a) => re.test(a))
}

/**
 * Devuelve null si el comando no es amplio, o { motivo } si lo es.
 */
function analizarComando(comando, herramienta = 'Bash') {
  if (typeof comando !== 'string') return null
  for (const seg of segmentos(comando, herramienta)) {
    const g = subcomandoGit(tokens(seg))
    if (!g) continue

    if (g.sub === 'add') {
      const amplio =
        g.args.some((a) => ['--all', '.', './', '.\\', '..', '../', '..\\', '*', ':/'].includes(a)) ||
        tieneFlagCorto(g.args, 'A') ||
        // `-u` con rutas es explicito; solo, se lleva todo lo trackeado.
        ((g.args.includes('--update') || tieneFlagCorto(g.args, 'u')) && g.args.every((a) => a.startsWith('-')))
      if (amplio) return { motivo: 'git add -A / git add . (incluye cambios de otros agentes)' }
    }

    if (g.sub === 'commit') {
      const amplio = g.args.includes('--all') || tieneFlagCorto(g.args, 'a')
      if (amplio) return { motivo: 'git commit -a (incluye todos los cambios trackeados)' }
    }
  }
  // Un texto entre comillas de varias lineas (el mensaje de un commit) no es un comando: puede nombrar estos flags.
  const sinTextos = comando.replace(/"[^"]*"|'[^']*'/g, (t) => (t.includes('\n') ? '""' : t))
  for (const seg of segmentos(sinTextos, herramienta)) {
    const g = subcomandoGit(tokens(seg))
    if (!g || !['commit', 'push'].includes(g.sub)) continue
    const corte = g.args.indexOf('--')
    const flags = corte === -1 ? g.args : g.args.slice(0, corte)
    // `git commit -n` es --no-verify; en push, -n es --dry-run.
    if (flags.includes('--no-verify') || (g.sub === 'commit' && flags.some((a) => /^-[aqvsep]*n/.test(a))))
      return { motivo: `git ${g.sub} --no-verify (saltea el hook)`, salida: 'Arregla lo que marca el hook; si no podes, avisale al owner.' }
    if (g.sub === 'push' && (flags.some((a) => /^--force/.test(a) || /^\+\S/.test(a)) || tieneFlagCorto(flags, 'f')))
      return { motivo: 'git push forzado (reescribe el remoto)', salida: 'Integra con git fetch y git merge --no-edit origin/<rama>, y volve a pushear.' }
  }
  return null
}

const MENSAJE =
  'Bloqueado por tools/hooks/bloqueo-git-amplio.cjs: {motivo}.\n'

const SALIDA =
  'Commitea con pathspec, nombrando SOLO tus archivos:\n' +
  '  git commit -m "..." -- <archivos>\n' +
  'Antes revisa: git diff --cached --name-only'

function main() {
  const entrada = leerEntrada()
  if (!entrada || !['Bash', 'PowerShell'].includes(entrada.tool_name)) process.exit(0)
  const res = analizarComando(entrada.tool_input && entrada.tool_input.command, entrada.tool_name)
  if (!res) process.exit(0)
  process.stderr.write(MENSAJE.replace('{motivo}', res.motivo) + (res.salida || SALIDA) + '\n')
  process.exit(2)
}

if (require.main === module) main()
module.exports = { analizarComando, tokens, segmentos }
