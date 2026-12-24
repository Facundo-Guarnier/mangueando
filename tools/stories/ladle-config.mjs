/**
 * → COPIAR A: `.ladle/config.mjs` (raíz del repo).
 *
 * [COMPLETAR] `port`: el del repo +1000, o el que quede libre. Registro: `guarnold-hub/PUERTOS.md`.
 * [COMPLETAR] `hmrPort`: el mismo menos 40000. Sin él, todo Ladle prueba primero el 24678: si dos
 * arrancan a la vez los dos lo eligen, y en el que pierde fallan todas las stories.
 */
export default {
  port: 61000,
  hmrPort: 21000,
  stories: 'src/stories/**/*.stories.{ts,tsx}',
  addons: {
    // Corre axe sobre la story montada. ⊥ reemplaza al test de a11y de la suite: acá se ve
    // mientras se diseña, que es cuando arreglarlo cuesta poco.
    a11y: true,
  },
}
