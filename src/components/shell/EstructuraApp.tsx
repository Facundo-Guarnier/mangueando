import { Suspense, useEffect } from 'react'
import { ChartLine, CreditCard, SlidersHorizontal, TriangleAlert } from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { AppShell } from '@/components/app-shell'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { EsqueletoLista } from '@/components/esqueleto-lista'
import { PieGuarnold } from '@/components/PieGuarnold'
import { SelectorTema } from '@/components/selector-tema'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { useApp } from '@/estado/contexto'
import { LogoMangueando } from './LogoMangueando'

const DESTINOS = [
  { id: 'cuotas', etiqueta: 'Cuotas', icono: <CreditCard /> },
  { id: 'simulador', etiqueta: 'Simulador', icono: <ChartLine /> },
  { id: 'supuestos', etiqueta: 'Supuestos', icono: <SlidersHorizontal /> },
]
const MARCA = { nombre: 'Mangueando', logo: <LogoMangueando /> }
const AVISO = {
  danado: {
    titulo: 'No se pudo leer lo que tenías guardado',
    detalle:
      'La app arrancó con los valores iniciales. Quedó una copia de lo anterior en el navegador.',
  },
  sin_acceso: {
    titulo: 'El navegador no deja guardar',
    detalle: 'Podés usar la app, pero al cerrarla se pierden los cambios.',
  },
}

export function EstructuraApp() {
  const { pathname } = useLocation()
  const { aviso } = useApp()
  const actual = DESTINOS.find((d) => pathname.startsWith(`/${d.id}`))

  useEffect(() => {
    document.title = actual ? `${actual.etiqueta} · Mangueando` : 'Mangueando'
    window.scrollTo(0, 0)
  }, [actual])

  return (
    <AppShell
      marca={MARCA}
      claveColapso="mangueando:shell:colapsado"
      destinos={DESTINOS.map((d) => ({
        ...d,
        activo: d === actual,
        enlace: <Link to={`/${d.id}`} />,
      }))}
      pie={
        <PieGuarnold nombre="Mangueando" repoUrl="https://github.com/Facundo-Guarnier/mangueando" />
      }
      flotante={<SelectorTema flotante />}
    >
      {aviso ? (
        <div className="px-3 pt-4 min-[600px]:px-4">
          <Alert>
            <TriangleAlert />
            <AlertTitle>{AVISO[aviso].titulo}</AlertTitle>
            <AlertDescription>{AVISO[aviso].detalle}</AlertDescription>
          </Alert>
        </div>
      ) : null}
      {/* `key`: al ir a otra pantalla, un error de la anterior no se queda puesto. */}
      <ErrorBoundary key={pathname} nombre={pathname}>
        <Suspense
          fallback={
            <div className="p-4">
              <EsqueletoLista />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </ErrorBoundary>
    </AppShell>
  )
}
