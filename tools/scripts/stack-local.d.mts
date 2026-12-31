export function hayComando(nombre: string): boolean
export function elegirCli(opciones?: {
  env?: Record<string, string | undefined>
  tieneSupa?: boolean
}): 'supabase' | 'supa'
export function cliActual(): 'supabase' | 'supa'
export function ejecutarCli(args: string[], opciones?: Record<string, unknown>): string
export function parsearEnv(texto: string): Record<string, string>
export function entornoSupabase(): Record<string, string>
export function mensajeBaseCaida(): string
export function conexionDesdeUrl(
  dbUrl: string,
  cambios?: { usuario?: string; clave?: string; base?: string }
): { host: string; port: string; usuario: string; clave: string; base: string }
export function argumentosPsql(
  conexion: { host: string; port: string; usuario: string; clave: string; base: string },
  extra?: string[]
): { args: string[]; env: NodeJS.ProcessEnv }
export function hayPsql(): boolean
export function mensajeSinPsql(): string
export function ejecutarArchivoSql(dbUrl: string, sql: string | Buffer): Promise<void>
export function anfitrionDocker(opciones?: {
  env?: Record<string, string | undefined>
  leerCache?: () => string | null
}): string | null
export function leerCacheSupa(archivo?: string): string | null
export const MENSAJE_SIN_SERVER: string
export function comandoDocker(
  args: string[],
  anfitrion?: string | null,
  env?: Record<string, string | undefined>
): [string, string[]]
export function projectIdDeConfig(raiz?: string): string | null
export function contenedorDb(projectId: string): string
export function ejecutarPsql(
  dbUrl: string,
  opciones?: {
    usuario?: string
    clave?: string
    base?: string
    args?: string[]
    input?: string | Buffer
  }
): { status: number | null; stdout: string; stderr: string }
export function volcarLocal(flags?: string[]): string
