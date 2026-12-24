/**
 * ¿Corre adentro del WebView nativo (APK) o en un browser?
 *
 * 📋 MOLDE. Esta versión es la de un proyecto **solo web**: siempre `false`, sin depender de
 * Capacitor. El día que el proyecto sume APK (🔗 `guarnold-hub/base-proyectos/docs/guides/capacitor-android.md`), el cuerpo
 * pasa a `return Capacitor.isNativePlatform()` (`import { Capacitor } from '@capacitor/core'`) y
 * nada más cambia: `useVersionObsoletaNativa` y el registro del SW ya preguntan acá.
 *
 * Envuelto en un módulo propio, y ⊥ llamado directo desde donde se necesita: es un punto único que
 * los tests pueden mockear sin simular el runtime nativo completo.
 */
export function esPlataformaNativa(): boolean {
  return false
}

/**
 * ¿Corresponde registrar el service worker?
 *
 * 🔴 **`import.meta.env.PROD` solo ⊥ alcanza.** El APK se arma con un build de producción ∴ ahí
 * `PROD` también es `true`: guardar el registro únicamente tras esa bandera mete el SW adentro del
 * WebView. La condición de plataforma es de **runtime**, a propósito: `tests/pwa/` corre contra
 * `vite preview` y ! seguir registrando el SW.
 */
export function debeRegistrarServiceWorker(
  // Inyectada: `import.meta.env.PROD` es una constante inlineada por Vite ∴ desde un test ⊥ se mueve.
  esProduccion: boolean = import.meta.env.PROD
): boolean {
  return esProduccion && !esPlataformaNativa() && 'serviceWorker' in navigator
}
