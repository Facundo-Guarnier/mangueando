import { apagarPreview } from './servidor'

/** El test de offline ya lo apaga; esto es por si la corrida se cae antes de llegar. */
export default async function globalTeardown() {
  await apagarPreview()
}
