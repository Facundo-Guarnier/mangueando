import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/roboto-flex'
import './index.css'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { reportarError } from '@/errores'
import { ProveedorTema } from '@/lib/proveedor-tema'
import { SEMILLA_DEL_TEMA, SEMILLAS } from '@/lib/semillas'
import { iniciarTecladoEnPantalla } from '@/lib/teclado-en-pantalla'
import App from './App'

iniciarTecladoEnPantalla()

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((e: unknown) => {
      reportarError(e instanceof Error ? e : new Error(String(e)), { donde: 'service worker' })
    })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* `public/tema-inicial.js` sale de `scriptAntiParpadeo()`: se regenera si acá se agregan `claves`,
        `modoPorDefecto`, `semillaPorDefecto` o `custom`, o si cambia `tema-dinamico.ts`. */}
    <ProveedorTema semillaDelTema={SEMILLA_DEL_TEMA} semillas={SEMILLAS}>
      <ErrorBoundary nombre="raíz">
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </ErrorBoundary>
    </ProveedorTema>
  </StrictMode>
)
