import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { HOST, PUERTO_BASE, estaLibre } from './puerto'
import { entornoSupabase } from '../../tools/scripts/stack-local.mjs'

/**
 * Puerto del preview. ⊥ es fijo: lo resuelve `playwright.pwa.config.ts` (primer libre desde
 * `PUERTO_BASE`) y lo deja en `PWA_PUERTO` para el global-setup y los workers, que lo heredan.
 *
 * 🔴 Con el 4173 fijo, un `vite preview` AJENO (de otra sesión, con otro build y otra base) que ya
 * ocupaba el puerto atendía los tests: el nuestro moría por `--strictPort`, pero el puerto
 * contestaba igual (el ajeno) y el login del seed daba «Email o contraseña incorrectos» contra
 * una app construida para otra base (#643). Por eso además se escucha en `127.0.0.1` (⊥ `localhost`,
 * que resuelve a ::1 o 127.0.0.1 según quién pregunte) y se exige puerto libre antes de arrancar.
 */
export const PUERTO = Number(process.env.PWA_PUERTO ?? PUERTO_BASE)
export const BASE = `http://${HOST}:${PUERTO}`

const PID = join(process.cwd(), 'tests', 'pwa', '.servidor.pid')

/**
 * El `preview` lo arranca ESTE archivo y ⊥ el `webServer` de Playwright, por un motivo puntual:
 * **el test de offline ! poder apagarlo**.
 *
 * Playwright ⊥ expone el proceso de su `webServer` ∴ desde un test ⊥ hay forma de matarlo. Y el
 * `context.setOffline()` ⊥ alcanza acá: medido, corta las cargas de subrecursos del documento
 * pero un `fetch()` que sale por el service worker **igual llega al server**. Con esa red a medias
 * ⊥ se puede distinguir "la app arrancó del cache" de "el SW fue a buscarlo a la red igual", que
 * es justo lo único que el test tiene que decidir.
 *
 * Apagar el server ⊥ deja lugar a interpretación: si la app renderiza, salió del cache.
 */
/**
 * El build embebe lo que haya en `.env`, y ese `.env` apunta al proyecto **remoto**. Un `preview`
 * con esas credenciales sería la app de produccion corriendo contra la base viva, en una suite que
 * ademas la deja sin red y recarga. Nada de aca escribe, pero el riesgo ⊥ vale: se construye
 * contra la Supabase LOCAL, igual que el E2E.
 */
export function entornoSupabaseLocal() {
  let entorno: Record<string, string>
  try {
    entorno = entornoSupabase()
  } catch (error) {
    throw new Error(
      `PWA: ${(error as Error).message}\n` +
        '⊥ se cae a la del .env a propósito: esa es la base REMOTA, y este build se sirve entero.'
    )
  }
  const url = entorno.API_URL
  const key = entorno.PUBLISHABLE_KEY ?? entorno.ANON_KEY
  if (!url || !key) throw new Error('PWA: `status -o env` ⊥ devolvió API_URL/PUBLISHABLE_KEY.')
  return { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key }
}

export async function arrancarPreview() {
  // Defensa: si algo ajeno tiene el puerto, `esperarPuerto(true)` daría por bueno SU server.
  if (!(await estaLibre(PUERTO))) {
    throw new Error(`PWA: el puerto ${PUERTO} ya está ocupado por otro proceso; ⊥ se reutiliza.`)
  }
  // `node node_modules/vite/bin/vite.js` y ⊥ `npx`: en Windows `npx` es un `.cmd` y Node ya ⊥ deja
  // spawnearlo sin `shell: true` (EINVAL) — y con shell quedaría un proceso intermedio, o sea que
  // el PID guardado ⊥ sería el del server y el `kill` del test ⊥ mataría nada. Esta forma es la
  // misma en Windows y en CI.
  const hijo = spawn(
    process.execPath,
    [
      join(process.cwd(), 'node_modules', 'vite', 'bin', 'vite.js'),
      'preview',
      '--host',
      HOST,
      '--port',
      String(PUERTO),
      '--strictPort',
    ],
    { stdio: 'ignore', detached: process.platform !== 'win32', env: { ...process.env } }
  )
  hijo.unref()
  writeFileSync(PID, String(hijo.pid))
  await esperarPuerto(true, 60_000)
}

/**
 * Lo levanta solo si está apagado. El PID guardado es la marca: `apagarPreview` lo borra y
 * `arrancarPreview` lo escribe. Un `arrancarPreview` con el server ya arriba ⊥ fallaría a la
 * vista: el `--strictPort` mata al hijo nuevo, el puerto igual contesta (el viejo) y el PID que
 * queda guardado es el del muerto ∴ el `apagarPreview` del test de offline ⊥ apagaría nada.
 */
export async function asegurarPreview() {
  if (!existsSync(PID)) await arrancarPreview()
}

/** Mata el preview y ⊥ vuelve hasta que el puerto deja de contestar de verdad. */
export async function apagarPreview() {
  if (!existsSync(PID)) return
  const pid = Number(readFileSync(PID, 'utf8'))
  rmSync(PID, { force: true })
  try {
    process.kill(pid)
  } catch {
    return // ya no estaba
  }
  // Sin esta espera el test seguiría con un server que todavía contesta, y el "offline" sería
  // una carrera que a veces gana el cache y a veces la red — un test que parpadea sin decir por qué.
  await esperarPuerto(false, 20_000)
}

async function esperarPuerto(vivo: boolean, limiteMs: number) {
  const hasta = Date.now() + limiteMs
  while (Date.now() < hasta) {
    // `cache` es válido en el `fetch` de Node (undici) y hace falta: sin él, un 200 cacheado
    // haría creer que el preview sigue arriba después de apagarlo. El cast existe solo porque
    // `tsconfig.node.json` declara `lib: ["ES2023"]` sin los tipos de DOM ∴ su `RequestInit` ⊥
    // tiene la propiedad. Se destapa al sumar `playwright.pwa.config.ts` a ese `include` — y ese
    // config ! estar incluido, o este archivo ⊥ lo chequea nadie.
    const responde = await fetch(BASE, { cache: 'no-store' } as RequestInit)
      .then(() => true)
      .catch(() => false)
    if (responde === vivo) return
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(
    `PWA: el preview ⊥ llegó a estar ${vivo ? 'arriba' : 'abajo'} en ${limiteMs / 1000}s.`
  )
}
