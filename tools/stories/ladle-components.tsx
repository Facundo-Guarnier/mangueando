import type { GlobalProvider } from '@ladle/react'
import { useLayoutEffect } from 'react'
import '../src/index.css'

/**
 * → COPIAR A: `.ladle/components.tsx` (RAÍZ del repo, ⊥ `src/`).
 *
 * [COMPLETAR] Si `src/main.tsx` monta proveedores (i18n, textos del registro, avisos), van también acá,
 * envolviendo a `children`. El import del CSS y el fondo ⊥ se sacan nunca.
 *
 * Lo que TODA story necesita: los estilos, el modo y el fondo de la app.
 *
 * ## 1. El CSS
 *
 * Sin el import de `index.css` el catálogo se ve **sin Tailwind** —todo apilado, sin colores— y
 * **⊥ falla nada**: el server levanta, las stories renderizan, cero errores en consola. Medido en el
 * piloto: 14 de 14 stories rotas así, desde el día uno.
 *
 * **Verificalo con un dato** — en la consola del navegador, con una story abierta:
 *
 * ```js
 * const d = document.createElement('div'); d.className = 'flex'
 * document.body.appendChild(d); getComputedStyle(d).display   // 'flex' = OK
 * ```
 *
 * ## 2. El modo claro / oscuro
 *
 * El botón de tema de Ladle cambia `data-theme` en el `<html>`, y eso ⊥ es lo que lee la app: el tema se
 * define por la clase `.dark` (`src/styles/tema.css` o `tema-m3.css`). Acá se traduce uno al otro. Una app
 * que sigue al sistema (`prefers-color-scheme`) borra el `useLayoutEffect`.
 *
 * ## 3. 🔴 El fondo
 *
 * Ladle pinta su contenedor de blanco o de `#141414`, que ⊥ es el fondo de TU app. Un fondo casi-correcto
 * es peor que uno obviamente mal: se juzga el contraste contra algo que ⊥ existe en producción. ∴ la story
 * pinta el suyo, con el `--md-surface` del tema.
 *
 * ⚠️ Este archivo **⊥ tiene HMR**: editarlo con el server corriendo ⊥ hace nada. Reiniciá Ladle.
 */
export const Provider: GlobalProvider = ({ children, globalState }) => {
  const oscuro = globalState.theme === 'dark'
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', oscuro)
  }, [oscuro])

  // Con `style` y ⊥ con clases: Tailwind solo busca clases en `src/` (`@source` de `src/index.css`).
  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'hsl(var(--md-surface))',
        color: 'hsl(var(--md-on-surface))',
      }}
    >
      {children}
    </div>
  )
}
