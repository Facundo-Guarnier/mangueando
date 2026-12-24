import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import {
  aplicarVariablesTema,
  CLAVES_TEMA_PREDETERMINADAS,
  esSemillaValida,
  firmaTema,
  generarVariablesTema,
  quitarVariablesTema,
  SEMILLAS_PREDETERMINADAS,
  type ClavesTema,
  type ColoresCustom,
  type ModoTema,
  type SemillaTema,
} from '@/lib/tema-dinamico'

/**
 * Proveedor del tema elegido por el usuario: modo (claro, oscuro o sistema) y semilla de color.
 *
 * - Modo: en `<html>` pone `.dark` si el modo resuelto es oscuro y `.light` si es claro (y saca la
 *   otra). En `sistema` sigue `prefers-color-scheme` en vivo. Al desmontar, `<html>` vuelve a las
 *   clases que tenía al montar.
 *   - Tema estático `oscuro: "clase"` (lo normal en el registro): funciona en los tres modos.
 *   - `oscuro: "media"` o `"ambos"`: `.light` apaga el bloque `@media … :root:not(.light)`, así que
 *     «Claro» funciona con el sistema en oscuro. Forzar «Oscuro» con el sistema en claro necesita
 *     un bloque `.dark` en el CSS: con `"media"` no lo hay, y sin semilla el oscuro no se ve (con
 *     semilla sí, porque las variables van en línea). Para usar el selector de modo, `"clase"` o
 *     `"ambos"`.
 * - Semilla: si hay una elegida (o el proveedor se monta con `semillaPorDefecto`), genera las
 *   variables del contrato con el mismo algoritmo que la skill material-you y las escribe en línea
 *   en `<html>`, pisando las del tema estático. Si la app tiene colores `custom` en `tema-m3.json`,
 *   se pasan en `custom` para que también se regeneren con la semilla. Sin semilla no toca ninguna
 *   variable: manda el tema de la app. Las variables en línea son las del modo resuelto; un `.dark`
 *   anidado dentro de la página sigue usando el oscuro del tema estático.
 * - Persiste en `localStorage` (claves configurables; `persistir={false}` para no guardar nada).
 *   Guarda también las variables calculadas con su firma, para que `scriptAntiParpadeo()` (en
 *   `@/lib/tema-dinamico`) las aplique antes de la primera pintura.
 */

interface ValorTema {
  /** Modo elegido. */
  modo: ModoTema
  /** Modo efectivo: con `sistema`, el que pide el sistema operativo ahora. */
  modoResuelto: 'claro' | 'oscuro'
  setModo: (modo: ModoTema) => void
  /** Semilla activa (`#RRGGBB`), o `null` si manda el tema estático de la app. */
  semilla: string | null
  /** Semilla del tema estático de la app, si la app la informa. Es la vigente cuando `semilla` es `null`. */
  semillaDelTema: string | null
  setSemilla: (semilla: string | null) => void
  /** Semillas que ofrece el selector. */
  semillas: SemillaTema[]
  /** Vuelve al modo y a la semilla por defecto y borra lo guardado. */
  restablecer: () => void
  /** `true` si el modo y la semilla son los de por defecto. */
  esPorDefecto: boolean
}

const TemaContext = createContext<ValorTema | null>(null)

const CONSULTA_OSCURO = '(prefers-color-scheme: dark)'
const MODOS: ModoTema[] = ['claro', 'oscuro', 'sistema']

// En el servidor no hay `document`: el efecto de layout se cambia por uno normal (no corre).
const useEfectoTema = typeof window === 'undefined' ? useEffect : useLayoutEffect

function leer(clave: string): string | null {
  try {
    return window.localStorage.getItem(clave)
  } catch {
    return null
  }
}

function escribir(clave: string, valor: string | null) {
  try {
    if (valor === null) window.localStorage.removeItem(clave)
    else window.localStorage.setItem(clave, valor)
  } catch {
    // Almacenamiento bloqueado (modo privado, cuota): el tema funciona igual, sin persistir.
  }
}

function sistemaOscuro(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(CONSULTA_OSCURO).matches
    : false
}

interface ProveedorTemaProps {
  children: ReactNode
  /** Semillas que ofrece el selector. Por defecto, `SEMILLAS_PREDETERMINADAS`. */
  semillas?: SemillaTema[]
  /**
   * Semilla con la que arranca si el usuario no eligió otra. Sin ella (el default), manda el tema
   * estático de la app hasta que el usuario elija una.
   */
  semillaPorDefecto?: string | null
  /**
   * Semilla con la que se generó el tema estático de la app (la de `tema-m3.json`). No cambia ningún
   * color: sirve para que el selector la muestre marcada mientras el usuario no elija otra, y para que
   * elegirla sea volver al tema de la app. Tiene que estar en `semillas` para que se vea.
   */
  semillaDelTema?: string | null
  /** Modo con el que arranca si el usuario no eligió otro. Por defecto, `sistema`. */
  modoPorDefecto?: ModoTema
  /** Claves de `localStorage`. Se pasan solo las que cambian. */
  claves?: Partial<ClavesTema>
  /** Colores `custom` de la app (los de `tema-m3.json`): nombre → `#RRGGBB`. */
  custom?: ColoresCustom
  /**
   * `false`: ni lee ni escribe `localStorage` (catálogo, demos): arranca siempre en los valores por
   * defecto. Por defecto, `true`.
   */
  persistir?: boolean
}

function ProveedorTema({
  children,
  semillas = SEMILLAS_PREDETERMINADAS,
  semillaPorDefecto = null,
  semillaDelTema = null,
  modoPorDefecto = 'sistema',
  claves,
  custom,
  persistir = true,
}: ProveedorTemaProps) {
  // Claves sueltas (no el objeto): un `claves={{…}}` literal no recrea los callbacks en cada render.
  const k: ClavesTema = {
    modo: claves?.modo ?? CLAVES_TEMA_PREDETERMINADAS.modo,
    semilla: claves?.semilla ?? CLAVES_TEMA_PREDETERMINADAS.semilla,
    variables: claves?.variables ?? CLAVES_TEMA_PREDETERMINADAS.variables,
  }
  const semillaInicial = esSemillaValida(semillaPorDefecto) ? semillaPorDefecto : null
  const semillaEstatica = esSemillaValida(semillaDelTema) ? semillaDelTema : null
  // La del tema estático es no tener semilla propia. Con otra `semillaPorDefecto` no se puede: sin nada
  // guardado, al recargar volvería esa.
  const esLaDelTema = (hex: string | null) =>
    semillaInicial === null &&
    semillaEstatica !== null &&
    hex?.toLowerCase() === semillaEstatica.toLowerCase()
  // Por su firma: un `custom={{…}}` literal no regenera nada en cada render.
  const firmaCustom = firmaTema('', custom)
  const customEstable = useMemo(() => custom, [firmaCustom])
  const leerSi = (clave: string) =>
    typeof window === 'undefined' || !persistir ? null : leer(clave)
  const escribirSi = (clave: string, valor: string | null) => {
    if (persistir) escribir(clave, valor)
  }

  const [modo, setModoEstado] = useState<ModoTema>(() => {
    const guardado = leerSi(k.modo)
    return MODOS.includes(guardado as ModoTema) ? (guardado as ModoTema) : modoPorDefecto
  })
  const [semilla, setSemillaEstado] = useState<string | null>(() => {
    const guardada = leerSi(k.semilla)
    return esSemillaValida(guardada) && !esLaDelTema(guardada) ? guardada : semillaInicial
  })
  const [oscuroSistema, setOscuroSistema] = useState(sistemaOscuro)

  // `sistema` sigue al sistema operativo en vivo.
  useEffect(() => {
    if (modo !== 'sistema' || typeof window.matchMedia !== 'function') return
    const consulta = window.matchMedia(CONSULTA_OSCURO)
    const cambiar = () => setOscuroSistema(consulta.matches)
    cambiar()
    consulta.addEventListener('change', cambiar)
    return () => consulta.removeEventListener('change', cambiar)
  }, [modo])

  const oscuro = modo === 'oscuro' || (modo === 'sistema' && oscuroSistema)

  // Al desmontar, `<html>` vuelve a las clases de modo que tenía al montar. Va antes que el efecto
  // que las cambia, para leerlas intactas.
  useEfectoTema(() => {
    const clases = document.documentElement.classList
    const previas = { oscuro: clases.contains('dark'), claro: clases.contains('light') }
    return () => {
      clases.toggle('dark', previas.oscuro)
      clases.toggle('light', previas.claro)
    }
  }, [])

  useEfectoTema(() => {
    const clases = document.documentElement.classList
    clases.toggle('dark', oscuro)
    clases.toggle('light', !oscuro)
  }, [oscuro])

  useEfectoTema(() => {
    if (!semilla) {
      quitarVariablesTema(undefined, customEstable)
      escribirSi(k.variables, null)
      return
    }
    aplicarVariablesTema(generarVariablesTema(semilla, oscuro, customEstable))
    // Al cambiar de semilla o de modo, y al desmontar: el tema estático vuelve a mandar.
    return () => quitarVariablesTema(undefined, customEstable)
  }, [semilla, oscuro, customEstable, k.variables, persistir])

  // Una guardada antes de que la app informara `semillaDelTema`: si quedara, volvería al cambiar el tema.
  useEffect(() => {
    if (persistir && esLaDelTema(leer(k.semilla))) escribir(k.semilla, null)
  }, [k.semilla, persistir, semillaInicial, semillaEstatica])

  // El caché para el script anti-parpadeo: los dos modos de la semilla activa, con su firma.
  useEffect(() => {
    if (!semilla) return
    escribirSi(
      k.variables,
      JSON.stringify({
        firma: firmaTema(semilla, customEstable),
        claro: generarVariablesTema(semilla, false, customEstable),
        oscuro: generarVariablesTema(semilla, true, customEstable),
      })
    )
  }, [semilla, customEstable, k.variables, persistir])

  const setModo = useCallback(
    (nuevo: ModoTema) => {
      setModoEstado(nuevo)
      if (persistir) escribir(k.modo, nuevo)
    },
    [k.modo, persistir]
  )

  const setSemilla = useCallback(
    (nueva: string | null) => {
      const valida = esSemillaValida(nueva) && !esLaDelTema(nueva) ? nueva : null
      setSemillaEstado(valida)
      if (persistir) escribir(k.semilla, valida)
    },
    [k.semilla, persistir, semillaInicial, semillaEstatica]
  )

  const restablecer = useCallback(() => {
    if (persistir) {
      escribir(k.modo, null)
      escribir(k.semilla, null)
    }
    setModoEstado(modoPorDefecto)
    setSemillaEstado(semillaInicial)
  }, [k.modo, k.semilla, modoPorDefecto, semillaInicial, persistir])

  const valor = useMemo<ValorTema>(
    () => ({
      modo,
      modoResuelto: oscuro ? 'oscuro' : 'claro',
      setModo,
      semilla,
      semillaDelTema: semillaEstatica,
      setSemilla,
      semillas,
      restablecer,
      esPorDefecto:
        modo === modoPorDefecto &&
        (semilla ?? '').toLowerCase() === (semillaInicial ?? '').toLowerCase(),
    }),
    [
      modo,
      oscuro,
      setModo,
      semilla,
      semillaEstatica,
      setSemilla,
      semillas,
      restablecer,
      modoPorDefecto,
      semillaInicial,
    ]
  )

  return <TemaContext.Provider value={valor}>{children}</TemaContext.Provider>
}

/** El tema vigente. Requiere `ProveedorTema` más arriba. */
function useTema(): ValorTema {
  const valor = useContext(TemaContext)
  if (!valor) throw new Error('useTema necesita un <ProveedorTema> más arriba.')
  return valor
}

export { ProveedorTema, useTema, type ProveedorTemaProps, type ValorTema }
