import { execSync } from 'node:child_process'
import { arrancarPreview, entornoSupabaseLocal } from './servidor'

/**
 * Build + preview, acá y ⊥ en `webServer`. Ver `tests/pwa/servidor.ts` para el motivo.
 *
 * El build se hace SIEMPRE, sin reusar `dist/`: un `dist/` de otra corrida haría que estos tests
 * validen un artefacto que ⊥ corresponde al código — el mismo falso verde que ya apareció en
 * `tools/scripts/verificar-bundle.mjs`, donde el build falló, `dist/` quedó intacto y el chequeo
 * dio verde sobre el build anterior.
 */
export default async function globalSetup() {
  // Falsa alarma: el comando es fijo y corre en la PC o el CI, donde `npm` se resuelve por el PATH a propósito.
  // eslint-disable-next-line sonarjs/no-os-command-from-path
  execSync('npm run build', {
    stdio: 'inherit',
    env: { ...process.env, ...entornoSupabaseLocal() },
  })
  await arrancarPreview()
}
