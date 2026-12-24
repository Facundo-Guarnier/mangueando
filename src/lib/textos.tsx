import { createContext, useContext, useMemo, type ReactNode } from 'react'

/**
 * Textos de los componentes del registro: nombres accesibles (la ✕ de un diálogo, el botón de
 * borrar una búsqueda), textos de los estados de consulta y de las piezas funcionales.
 *
 * Van en un CONTEXTO con valores por defecto en castellano, sin i18n adentro de los componentes:
 * el registro no depende de ningún paquete de traducción. Sin proveedor,
 * cada componente usa los textos de `TEXTOS_ES`. Una app traducida monta `ProveedorTextos` con los
 * suyos (por ejemplo, armados con su `t()`), y puede pasar solo los que cambia: el resto se completa
 * con los defaults.
 *
 * Prioridad dentro de un componente: la prop explícita > el contexto > el default.
 */

/** Causa de un error de consulta, ya clasificada por la app (el registro no conoce el backend). */
export type CausaError = 'sin-conexion' | 'servidor' | 'sin-permiso' | 'no-existe' | 'desconocida'

export interface TextosUi {
  /** Nombre accesible de la ✕ de diálogos y hojas. */
  cerrar: string
  /** Título oculto de un buscador o de una paleta sin título propio. */
  buscar: string
  /** Botón que vacía un buscador. */
  borrarBusqueda: string
  /** Botón que quita un chip; se le agrega el texto del chip si lo hay. */
  quitar: string
  /** Rol accesible de una alerta sin título. */
  alerta: string
  /** Nombre accesible de una tarjeta sin título. */
  tarjeta: string
  /** Texto oculto de los indicadores de carga. */
  cargando: string
  /** Botón que abre el menú o el panel de navegación. */
  abrirMenu: string
  /** Nombre accesible de la navegación principal. */
  navegacionPrincipal: string
  /** Nombre accesible de la región de notificaciones (toasts). */
  notificaciones: string
  /** Shell de la app: destino «Más» y su hoja, colapso del menú y bloque de cuenta. */
  mas: string
  masTitulo: string
  masDescripcion: string
  expandirMenu: string
  contraerMenu: string
  menuCuenta: string
  sesionActiva: string
  /** Badge de un destino: el punto («Pendiente») y lo que sigue al contador («3 pendientes»). */
  pendiente: string
  pendientes: string
  /** Botón para ver u ocultar una clave en un campo. */
  mostrarClave: string
  ocultarClave: string
  /** Diálogo de confirmación. */
  confirmar: string
  cancelar: string
  eliminar: string
  /** Paginador. */
  paginaAnterior: string
  paginaSiguiente: string
  paginaDeTotal: (pagina: number, total: number) => string
  /** Selector de filas por página y nombre accesible del paginador. */
  filasPorPagina: string
  paginado: string
  /** Tabla de datos con filtros. */
  filtros: string
  /** Opción de un filtro de selección que no filtra. */
  todos: string
  filtrosActivos: (cantidad: number) => string
  limpiarFiltros: string
  sinResultados: string
  conteoDeTotal: (visibles: number, total: number) => string
  /** Orden en la vista de tarjetas: selector de columna y botón del sentido (`aria-pressed`). */
  ordenarPor: string
  ordenDescendente: string
  /** Nombre de cada valor de un slider con varios (se suma al `aria-label` del slider). */
  valorDeRango: (indice: number, total: number) => string
  /** Pie de marca (`pie-marca`). */
  pieMarca: {
    /** Chip de versión de la app. */
    version: (version: string) => string
    /** Antes de la marca, si hay ancho (≥ 600 px; en la banda, ≥ 60rem de pie). */
    masProyectosEn: string
    /** Antes de la marca, con menos ancho. */
    por: string
    /** Botón que lleva al repositorio. */
    codigo: string
    /** Título del botón del repositorio. */
    verCodigo: string
  }
  /** Selector de tema (`selector-tema`). */
  selectorTema: {
    /** Nombre accesible del botón que abre el panel y título del panel. */
    abrir: string
    titulo: string
    modo: string
    claro: string
    oscuro: string
    sistema: string
    /** Grupo de semillas de color. */
    color: string
    restablecer: string
  }
  /** Estados de consulta (`estado-error`). */
  estado: {
    causas: Record<CausaError, { titulo: string; detalle: string }>
    reintentar: string
    detalleTecnico: string
  }
}

export const TEXTOS_ES: TextosUi = {
  cerrar: 'Cerrar',
  buscar: 'Buscar',
  borrarBusqueda: 'Borrar',
  quitar: 'Quitar',
  alerta: 'Alerta',
  tarjeta: 'Tarjeta',
  cargando: 'Cargando',
  abrirMenu: 'Abrir menú',
  navegacionPrincipal: 'Navegación principal',
  notificaciones: 'Notificaciones',
  mas: 'Más',
  masTitulo: 'Más opciones',
  masDescripcion: 'El resto de los destinos y tu cuenta.',
  expandirMenu: 'Expandir el menú',
  contraerMenu: 'Contraer el menú',
  menuCuenta: 'Menú de cuenta',
  sesionActiva: 'Sesión activa',
  pendiente: 'Pendiente',
  pendientes: 'pendientes',
  mostrarClave: 'Mostrar clave',
  ocultarClave: 'Ocultar clave',
  confirmar: 'Confirmar',
  cancelar: 'Cancelar',
  eliminar: 'Eliminar',
  paginaAnterior: 'Anterior',
  paginaSiguiente: 'Siguiente',
  paginaDeTotal: (pagina, total) => `Página ${pagina} de ${total}`,
  filasPorPagina: 'Filas por página',
  paginado: 'Paginado',
  filtros: 'Filtros',
  todos: 'Todos',
  filtrosActivos: (cantidad) => (cantidad > 0 ? `Filtros (${cantidad})` : 'Filtros'),
  limpiarFiltros: 'Limpiar filtros',
  sinResultados: 'Ningún resultado para estos filtros',
  conteoDeTotal: (visibles, total) => `${visibles} de ${total}`,
  ordenarPor: 'Ordenar por',
  ordenDescendente: 'Orden descendente',
  valorDeRango: (indice, total) =>
    total === 2 ? (indice === 0 ? 'mínimo' : 'máximo') : `valor ${indice + 1} de ${total}`,
  pieMarca: {
    version: (version) => `v${version}`,
    masProyectosEn: 'Más proyectos en',
    por: 'By',
    codigo: 'Código',
    verCodigo: 'Ver el código fuente',
  },
  selectorTema: {
    abrir: 'Cambiar el tema',
    titulo: 'Tema',
    modo: 'Modo',
    claro: 'Claro',
    oscuro: 'Oscuro',
    sistema: 'Sistema',
    color: 'Color',
    restablecer: 'Restablecer tema',
  },
  estado: {
    // La segunda línea de cada causa contesta la pregunta real del usuario: ¿perdí mis datos?
    causas: {
      'sin-conexion': {
        titulo: 'Estás sin conexión',
        detalle: 'Lo que ya tenías sigue guardado. Volvé a intentar cuando tengas red.',
      },
      servidor: {
        titulo: 'No se pudieron cargar tus datos',
        detalle: 'Fue un problema al traerlos: tus datos siguen ahí. Podés reintentar.',
      },
      'sin-permiso': {
        titulo: 'No tenés acceso a esto',
        detalle: 'Si creés que deberías, pedíselo a quien lo comparte.',
      },
      'no-existe': {
        titulo: 'Esto no existe o fue eliminado',
        detalle: 'Puede haberse borrado o movido.',
      },
      desconocida: {
        titulo: 'No se pudo cargar',
        detalle: 'Algo falló al traer los datos. Podés reintentar.',
      },
    },
    reintentar: 'Reintentar',
    detalleTecnico: 'Detalle técnico',
  },
}

/** Un `Partial` que baja a los objetos anidados (las funciones y los textos se reemplazan enteros). */
export type TextosParciales = ParcialProfundo<TextosUi>
type ParcialProfundo<T> = {
  [K in keyof T]?: T[K] extends (...args: never[]) => unknown
    ? T[K]
    : T[K] extends object
      ? ParcialProfundo<T[K]>
      : T[K]
}

const esObjeto = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** Completa `parcial` con `base`, bajando a los objetos anidados. No muta ninguno de los dos. */
export function combinarTextos(base: TextosUi, parcial: TextosParciales | undefined): TextosUi {
  if (!parcial) return base
  const mezclar = (b: Record<string, unknown>, p: Record<string, unknown>) => {
    const salida: Record<string, unknown> = { ...b }
    for (const [clave, valor] of Object.entries(p)) {
      if (valor === undefined) continue
      salida[clave] = esObjeto(valor) && esObjeto(b[clave]) ? mezclar(b[clave], valor) : valor
    }
    return salida
  }
  return mezclar(
    base as unknown as Record<string, unknown>,
    parcial as Record<string, unknown>
  ) as unknown as TextosUi
}

const TextosContext = createContext<TextosUi>(TEXTOS_ES)

/**
 * Proveedor opcional. Se puede anidar: cada nivel completa con lo que define el de arriba.
 *
 *   <ProveedorTextos textos={{ cerrar: t('cerrar'), estado: { reintentar: t('reintentar') } }}>
 */
export function ProveedorTextos({
  textos,
  children,
}: {
  readonly textos?: TextosParciales
  readonly children: ReactNode
}) {
  const padre = useContext(TextosContext)
  const valor = useMemo(() => combinarTextos(padre, textos), [padre, textos])
  return <TextosContext.Provider value={valor}>{children}</TextosContext.Provider>
}

/** Los textos vigentes: los del proveedor más cercano, o `TEXTOS_ES` si no hay ninguno. */
export function useTextos(): TextosUi {
  return useContext(TextosContext)
}
