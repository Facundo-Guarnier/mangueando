import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/roboto-flex'
import './index.css'
import { ProveedorTema } from '@/lib/proveedor-tema'
import { SEMILLA_DEL_TEMA, SEMILLAS } from '@/lib/semillas'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* `public/tema-inicial.js` sale de `scriptAntiParpadeo()`: se regenera si acá se agregan `claves`,
        `modoPorDefecto`, `semillaPorDefecto` o `custom`, o si cambia `tema-dinamico.ts`. */}
    <ProveedorTema semillaDelTema={SEMILLA_DEL_TEMA} semillas={SEMILLAS}>
      <App />
    </ProveedorTema>
  </StrictMode>
)
