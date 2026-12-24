import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { CLAVE_TOUR_VISTO, PASOS, type PasoTour } from './pasos'

/** ¿El ancla existe AHORA en el DOM? */
/**
 * Estar en el DOM ⊥ alcanza: tiene que VERSE. En móvil el sidebar está montado con `display:none`
 * (`hidden md:flex`) ∴ sus anclas existen, y el tour mostraba «El Inbox se vacía» flotando sobre
 * cualquier pantalla, apuntando a nada. Visto en QA mobile 2026-10-17.
 * `checkVisibility` falta en navegadores viejos (y en jsdom): ahí se cae al criterio anterior.
 */
function anclaVisible(ancla: string): Element | undefined {
  // Puede haber más de un elemento con la misma ancla (botón del header en desktop, FAB en móvil):
  // vale el primero que se VE.
  return Array.from(document.querySelectorAll(`[data-tour="${ancla}"]`)).find((el) =>
    typeof el.checkVisibility === 'function' ? el.checkVisibility() : true
  )
}

function estaEnPantalla(paso: PasoTour): boolean {
  return anclaVisible(paso.ancla) !== undefined
}

/**
 * 🔴 Espera a que las anclas terminen de MONTAR antes de decidir qué pasos hay.
 *
 * Sin esto el tour se mostraba con **2 pasos de 3**, y el que faltaba era el del FAB de captura —
 * la acción central de la app. Medido: cuando el popover ya es visible, las 3 anclas están en el
 * DOM; en el instante en que se filtraba, ⊥. La causa es que `AppShell` monta **antes** que la
 * ruta, que es `lazy()` ∴ un solo `requestAnimationFrame` después el chunk de `InboxPage` todavía
 * ⊥ llegó y `[data-tour="inbox-nuevo"]` ⊥ existe.
 *
 * ⚠️ Lo caro es que el tour se muestra **una vez en la vida** del usuario: ⊥ es "esta carga salió
 * incompleta", es que **ningún usuario nuevo llegó a ver ese paso nunca**. Y ⊥ había señal —
 * saltear un paso sin ancla es el comportamiento correcto y silencioso por diseño.
 *
 * Se vuelve a mirar hasta que estén TODAS o se acabe el plazo. El plazo importa: en móvil el
 * sidebar ⊥ se ve (está montado y oculto), y ahí saltear el paso es lo que corresponde.
 */
async function pasosEnPantalla(
  senal?: AbortSignal,
  intentos = 20,
  esperaMs = 100
): Promise<PasoTour[]> {
  let presentes = PASOS.filter(estaEnPantalla)
  for (let i = 0; i < intentos && presentes.length < PASOS.length; i++) {
    // 🔴 ! poder cancelarse. Sin esto el bucle sigue hasta 2 s DESPUES de que el componente se
    // desmontó, y toca `document` cuando ya ⊥ hay a quién avisarle: en los tests salta como
    // `ReferenceError: document is not defined` tras el teardown, y en la app significa que el
    // tour puede arrancar sobre una pantalla que el usuario ya dejó.
    // Lo agarró el gate de pre-commit, ⊥ un test: era una promesa rechazada sin dueño.
    if (senal?.aborted) return []
    await new Promise((resolver) => setTimeout(resolver, esperaMs))
    if (senal?.aborted) return []
    presentes = PASOS.filter(estaEnPantalla)
  }
  return presentes
}

/**
 * `localStorage` puede tirar excepción, ⊥ solo devolver null: en modo privado de algunos
 * navegadores, o con las cookies de sitio bloqueadas, **acceder** ya lanza. Sin el try/catch,
 * eso rompe el render del componente que llama al hook.
 */
function leerVisto(): boolean {
  try {
    return localStorage.getItem(CLAVE_TOUR_VISTO) === '1'
  } catch {
    // ⊥ se puede recordar → se asume visto. Molestar en cada carga es peor que ⊥ mostrarlo.
    return true
  }
}

function marcarVisto() {
  try {
    localStorage.setItem(CLAVE_TOUR_VISTO, '1')
  } catch {
    /* ⊥ se puede persistir; el tour ya se mostró en esta sesión igual */
  }
}

export function useTour() {
  const { t } = useTranslation()

  const arrancar = useCallback(
    async (senal?: AbortSignal) => {
      // Un paso cuyo ancla ⊥ está montada se SALTEA, ⊥ rompe el tour. Pasa siempre: el sidebar
      // ⊥ existe en móvil, y hay anclas que dependen de que haya datos.
      const pasos = await pasosEnPantalla(senal)
      if (pasos.length === 0 || senal?.aborted) return

      // `driver.js` + su CSS se cargan ACA, ⊥ arriba. El tour corre **una vez en la vida** de cada
      // usuario y con un import estático viajaba en el bundle inicial de todas las cargas de todos.
      // Se filtra ANTES de importar: si ⊥ hay pasos en pantalla, ⊥ se baja nada.
      const [{ driver }] = await Promise.all([
        import('driver.js'),
        import('driver.js/dist/driver.css'),
      ])

      driver({
        showProgress: pasos.length > 1,
        nextBtnText: t('tour.siguiente'),
        prevBtnText: t('tour.anterior'),
        doneBtnText: t('tour.listo'),
        steps: pasos.map((paso) => ({
          element: () => anclaVisible(paso.ancla) ?? document.body,
          popover: { title: t(paso.titulo), description: t(paso.texto) },
        })),
        // `onDestroyed` y ⊥ `onDestroyStarted`: corre tanto si termina como si lo cierra con Esc
        // o con la X. Marcarlo solo al terminar hace que el tour reaparezca a quien lo cerró,
        // que es exactamente a quien ⊥ lo quiere ver.
        onDestroyed: marcarVisto,
      }).drive()
    },
    [t]
  )

  const arrancarSiEsPrimeraVez = useCallback(
    async (senal?: AbortSignal) => {
      if (leerVisto()) return
      await arrancar(senal)
    },
    [arrancar]
  )

  return { arrancar, arrancarSiEsPrimeraVez, yaVisto: leerVisto }
}
