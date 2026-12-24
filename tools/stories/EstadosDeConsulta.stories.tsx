import type { Story } from '@ladle/react'
import { FolderKanban, StickyNote, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EstadoVacio } from '@/components/estado-vacio'
import { EstadoError, type CausaError } from '@/components/estado-error'
import { EsqueletoLista } from '@/components/esqueleto-lista'

/**
 * Los 4 estados de toda consulta, lado a lado.
 *
 * 🔗 `guarnold-hub/base-proyectos/docs/guides/estados-y-errores.md` del hub.
 *
 * ## Por qué esta story existe
 *
 * Medido el 2026-09-20: **1 de 13 páginas** manejaba `loading`, y **ninguna** distinguía error de
 * vacío. ⊥ era falta de ganas — era que los estados ⊥ se veían en ningún lado: para mirar un
 * "cargando" había que levantar la app, loguearse y tener la suerte de que la red tardara.
 *
 * Acá se ven los cuatro **sin navegar, sin sesión y sin red lenta** ∴ se pueden comparar. Que se
 * parezcan entre pantallas ⊥ sale de que alguien se acuerde: sale de mirarlos juntos.
 */
export default {
  title: 'Estados de consulta',
}

const Marco = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => (
  <section className="rounded-xl border border-outline-variant">
    <header className="border-b border-outline-variant bg-surface-container-low px-4 py-2">
      <h3 className="text-m3-label-md text-on-surface-variant">{titulo}</h3>
    </header>
    <div className="p-2">{children}</div>
  </section>
)

/**
 * 🔴 La story principal: los 4 **en el orden en que se evalúan**.
 *
 * El orden ⊥ es estético. `error` va ANTES que `empty` porque una consulta fallida devuelve
 * `undefined`, que también tiene largo 0 ∴ si se pregunta primero por el vacío, **el error ⊥ se
 * ve nunca** y el usuario lee "⊥ tenés nada" cuando en realidad ⊥ se pudo leer.
 */
export const LosCuatro: Story = () => (
  <div className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
    <p className="text-m3-body-md text-on-surface-variant">
      En este orden se evalúan en el código: <code>loading</code> → <code>error</code> →{' '}
      <code>empty</code> → <code>data</code>.
    </p>

    <Marco titulo="1 · loading — reserva el layout, ⊥ tapa la pantalla">
      <EsqueletoLista filas={3} />
    </Marco>

    <Marco titulo="2 · error — antes que el vacío, o ⊥ se ve nunca">
      <EstadoError causa="servidor" onReintentar={() => {}} />
    </Marco>

    <Marco titulo="3 · empty — decir qué falta Y la acción que lo llena">
      <EstadoVacio
        icono={StickyNote}
        titulo="[COMPLETAR: Sin <cosas> aún]"
        ayuda="[COMPLETAR: la acción que llena este vacío]"
      />
    </Marco>

    <Marco titulo="4 · data">
      <div className="flex flex-col gap-3">
        {['[COMPLETAR: una fila]', '[COMPLETAR: otra]', '[COMPLETAR: otra más]'].map((t) => (
          <div
            key={t}
            className="rounded-lg border border-outline-variant px-4 py-3 text-m3-body-md"
          >
            {t}
          </div>
        ))}
      </div>
    </Marco>
  </div>
)

/** Las 5 causas. La de abajo de cada una es **qué puede hacer el usuario**, que es lo que cambia. */
export const CausasDeError: Story = () => {
  const causas: [CausaError, string][] = [
    ['sin-conexion', 'Reintentar sirve: la red puede volver'],
    ['servidor', 'Reintentar sirve: puede ser pasajero'],
    ['sin-permiso', '⊥ ofrece reintentar — va a fallar SIEMPRE'],
    ['no-existe', '⊥ ofrece reintentar — ⊥ va a aparecer por insistir'],
    ['desconocida', 'Reintentar, porque ⊥ sabemos que sea inútil'],
  ]

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
      {causas.map(([causa, nota]) => (
        <Marco key={causa} titulo={causa}>
          <EstadoError causa={causa} onReintentar={() => {}} />
          <p className="pb-2 text-center text-m3-body-sm text-on-surface-variant">{nota}</p>
        </Marco>
      ))}
    </div>
  )
}

/** El vacío tiene variantes, y la diferencia ⊥ es cosmética: es si el usuario puede hacer algo. */
export const VariantesDeVacio: Story = () => (
  <div className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
    <Marco titulo="Accionable — lo normal">
      <EstadoVacio
        icono={FolderKanban}
        titulo="[COMPLETAR: Sin <otras cosas> aún]"
        ayuda="[COMPLETAR: por qué le conviene crear el primero]"
        accion={<Button size="sm">[COMPLETAR: acción]</Button>}
      />
    </Marco>

    <Marco titulo="⊥ accionable — una búsqueda sin resultados">
      <EstadoVacio icono={Search} titulo="[COMPLETAR: Sin resultados para «…»]" />
    </Marco>
  </div>
)

/** `grilla` para tarjetas (Notas, Proyectos) · `lista` para filas. ! parecerse a lo que viene. */
export const FormasDeEsqueleto: Story = () => (
  <div className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
    <Marco titulo="lista">
      <EsqueletoLista filas={4} />
    </Marco>
    <Marco titulo="grilla">
      <EsqueletoLista filas={10} forma="grilla" />
    </Marco>
  </div>
)
