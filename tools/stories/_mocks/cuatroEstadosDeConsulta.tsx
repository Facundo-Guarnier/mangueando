import { useEffect, useState, type ComponentType } from "react";
import type { Story } from "@ladle/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider, type QueryKey } from "@tanstack/react-query";

type Estado = "cargando" | "error" | "vacia" | "datos";

interface Opciones {
  /** La consulta cuyo estado se muestra: la que decide si la página carga, falla o está vacía. */
  principal: QueryKey;
  /** Qué devuelve `principal` cuando está vacía. */
  vacio: unknown;
  /** TODAS las consultas de la página con datos, incluida `principal`. */
  datos: [QueryKey, unknown][];
  ruta?: string;
}

const ERROR_DE_SERVIDOR = Object.assign(new Error("upstream connect error: 503"), { status: 503 });

/** Devuelve la función que deja `fetch` como estaba. */
function bloquearRedExterna(modo: "colgar" | "fallar"): () => void {
  const original = globalThis.fetch;
  globalThis.fetch = (entrada, init) => {
    const url =
      typeof entrada === "string" ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
    if (new URL(url, location.href).origin === location.origin) return original(entrada, init);
    return modo === "fallar"
      ? Promise.reject(new TypeError("Failed to fetch (red externa bloqueada en la story)"))
      : new Promise<Response>(() => {});
  };
  return () => {
    globalThis.fetch = original;
  };
}

/**
 * Las 4 stories de una PÁGINA que consulta con react-query, **sin tocar la red**.
 *
 * ## El truco, y por qué hace falta
 *
 * Una página con `useQuery` ejecuta su `queryFn` al montar — o sea, llama al backend real desde el
 * catálogo. Eso convierte la story en un test de integración disfrazado: depende de red y sesión,
 * y muestra datos distintos según quién mire. 🔗 `guarnold-hub/base-proyectos/docs/guides/design-system-y-stories.md`.
 *
 * ∴ el cliente arranca con **`enabled: false` por defecto**: la página ⊥ declara `enabled`, así
 * que el default gana y **ninguna consulta se ejecuta**, ni las que este helper ⊥ conoce. El
 * estado de cada una se siembra a mano en la cache:
 *
 * | Estado | Cómo se siembra |
 * |---|---|
 * | cargando | `status: 'pending'` + `fetchStatus: 'fetching'` ⟶ `isLoading` da true sin fetch real |
 * | error | `status: 'error'` con un error de servidor |
 * | vacía | `setQueryData(principal, vacio)` |
 * | datos | `setQueryData` de cada consulta |
 *
 * ## 🔴 Y una segunda barrera, en la red
 *
 * `enabled: false` ⊥ alcanza solo: si la página declara `enabled` explícito (`enabled: !!id`, lo
 * más común en una página de detalle), **ese valor gana** y la consulta corre contra el backend
 * real. La primera versión de este helper lo advertía en un comentario — y la primera página de
 * detalle que se probó lo hacía. Un comentario ⊥ es una barrera.
 *
 * ∴ mientras la story está montada, **todo `fetch` fuera del origen de Ladle** se intercepta:
 * - en «error», **falla** (como una red caída) — la consulta termina en error aunque corra;
 * - en las otras, **⊥ responde nunca** — la consulta se queda cargando, sin datos de nadie.
 *
 * Las consultas SEMBRADAS ⊥ llegan a pedir nada (datos frescos, `staleTime: Infinity`). La
 * barrera es para las que se escapan.
 */
export function cuatroEstadosDeConsulta(Pagina: ComponentType, opciones: Opciones) {
  const { principal, vacio, datos, ruta = "/" } = opciones;

  function sembrar(estado: Estado): QueryClient {
    const cliente = new QueryClient({
      defaultOptions: {
        queries: { enabled: false, retry: false, retryOnMount: false, staleTime: Infinity },
      },
    });
    for (const [clave, valor] of datos) cliente.setQueryData(clave, valor);

    const consulta = cliente.getQueryCache().build(cliente, { queryKey: principal });
    if (estado === "cargando") {
      consulta.setState({ status: "pending", fetchStatus: "fetching", data: undefined });
    } else if (estado === "error") {
      consulta.setState({
        status: "error",
        fetchStatus: "idle",
        data: undefined,
        error: ERROR_DE_SERVIDOR,
        errorUpdatedAt: Date.now(),
      });
    } else if (estado === "vacia") {
      cliente.setQueryData(principal, vacio);
    }
    return cliente;
  }

  const variante =
    (estado: Estado): Story =>
    () => {
      // En el inicializador de `useState` y ⊥ en un efecto: corre DURANTE el render, antes de que
      // los `useQuery` de la página se suscriban (eso pasa en sus efectos, después).
      const modo = estado === "error" ? "fallar" : "colgar";
      const [quitarLaDelRender] = useState(() => bloquearRedExterna(modo));
      /**
       * La del render se reemplaza por una que el cleanup SÍ saca. Así sobrevive al doble montaje
       * de React en modo estricto (montar → desmontar → montar): con un solo bloqueo, el primer
       * cleanup devolvía la red y el segundo montaje quedaba sin barrera.
       */
      useEffect(() => {
        quitarLaDelRender();
        return bloquearRedExterna(modo);
      }, [quitarLaDelRender, modo]);
      // `useState`: un cliente por story montada, ⊥ uno por render (se perdería la cache sembrada).
      const [cliente] = useState(() => sembrar(estado));
      return (
        <QueryClientProvider client={cliente}>
          <MemoryRouter initialEntries={[ruta]}>
            <Pagina />
          </MemoryRouter>
        </QueryClientProvider>
      );
    };

  return {
    Cargando: variante("cargando"),
    ConError: variante("error"),
    Vacia: variante("vacia"),
    ConDatos: variante("datos"),
  };
}
