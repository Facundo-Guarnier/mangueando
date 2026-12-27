import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AvisoActualizacion } from '@/components/AvisoActualizacion'
import { EstructuraApp } from '@/components/shell/EstructuraApp'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ProveedorApp } from '@/estado/ProveedorApp'
import Cuotas from '@/paginas/Cuotas'

// Cuotas es la inicial y va en el arranque. El simulador trae los gráficos, que pesan más que el resto de la app.
const Simulador = lazy(() => import('@/paginas/Simulador'))
const Supuestos = lazy(() => import('@/paginas/Supuestos'))

export default function App() {
  return (
    <TooltipProvider>
      <ProveedorApp>
        <Routes>
          <Route element={<EstructuraApp />}>
            <Route path="/cuotas" element={<Cuotas />} />
            <Route path="/simulador" element={<Simulador />} />
            <Route path="/supuestos" element={<Supuestos />} />
            <Route path="*" element={<Navigate to="/cuotas" replace />} />
          </Route>
        </Routes>
      </ProveedorApp>
      <Toaster />
      <AvisoActualizacion />
    </TooltipProvider>
  )
}
