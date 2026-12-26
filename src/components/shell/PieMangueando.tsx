import { PieMarca } from '@/components/pie-marca'

/** El pie de todas las pantallas: versión, código y firma. */
export function PieMangueando() {
  return (
    <PieMarca
      variante="banda"
      nombre="Mangueando"
      version={__APP_VERSION__}
      marca={{ nombre: 'Guarnold', url: 'https://guarnold.com.ar' }}
      repoUrl="https://github.com/Facundo-Guarnier/mangueando"
      firmaSrc="/guarnold_firma.png"
    />
  )
}
