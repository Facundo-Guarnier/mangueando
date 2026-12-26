import type { GlobalProvider } from '@ladle/react'
import { useLayoutEffect } from 'react'
import '@fontsource-variable/roboto-flex'
import '../src/index.css'

/**
 * Los estilos, el modo y el fondo de la app. Sin el import de `index.css` el catálogo se ve sin estilos y no falla
 * nada. El botón de tema de Ladle cambia `data-theme`; la app lee la clase `.dark`, así que acá se traduce.
 * Este archivo no se recarga solo: después de editarlo hay que reiniciar Ladle.
 */
export const Provider: GlobalProvider = ({ children, globalState }) => {
  const oscuro = globalState.theme === 'dark'
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', oscuro)
  }, [oscuro])

  // Con `style` y no con clases: Tailwind solo busca clases en `src/`.
  return (
    <div
      style={{
        minHeight: '100vh',
        padding: 16,
        background: 'hsl(var(--md-surface))',
        color: 'hsl(var(--md-on-surface))',
      }}
    >
      {children}
    </div>
  )
}
