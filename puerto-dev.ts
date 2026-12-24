import { loadEnv } from 'vite'

/**
 * El puerto del dev server, en UN solo lugar.
 *
 * Lo leen `vite.config.ts` (que levanta el server) y `playwright.config.ts` (que lo espera y le
 * apunta el `baseURL`). Tenerlo dos veces es la forma de que un dia digan cosas distintas: el dev
 * arrancaria en un puerto y la suite E2E esperaria en otro, y el error —un timeout esperando un
 * server que SI esta arriba— manda a buscar al lugar equivocado.
 *
 * El 5183 está anotado en el registro de puertos
 * del hub: un puerto que ⊥ esta ahi, ⊥ existe.
 *
 * ! el default vive ACA y ⊥ solo en el `.env`: el `.env` esta gitignoreado ∴ un clon nuevo o la
 * segunda maquina se quedarian sin asignacion y volverian al default de Vite. El `.env` sirve
 * para PISARLO en una maquina puntual (`VITE_DEV_PORT=8090`).
 *
 * ⚠️ Se usa `loadEnv` y ⊥ `process.env`: Playwright ⊥ lee los `.env` solo. Sin esto, poner
 * `VITE_DEV_PORT` en el `.env` movia el dev server y dejaba a Playwright mirando el puerto viejo.
 */
const PUERTO_POR_DEFECTO = 5183

export function puertoDev(mode = process.env.NODE_ENV ?? 'development'): number {
  return Number(loadEnv(mode, process.cwd(), '').VITE_DEV_PORT) || PUERTO_POR_DEFECTO
}

export const urlDev = (mode?: string) => `http://localhost:${puertoDev(mode)}`
