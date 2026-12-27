import { PieMarca, type PieMarcaProps } from '@/components/pie-marca'

type PieGuarnoldProps = Omit<PieMarcaProps, 'marca' | 'firmaSrc'>

/**
 * El pie de las apps de Guarnold. La app pasa su nombre y, si el código es público, `repoUrl`.
 * Copiado de `guarnold-hub/marca/`: un cambio de la marca se hace allá.
 */
export function PieGuarnold(props: PieGuarnoldProps) {
  return (
    <PieMarca
      variante="banda"
      version={__APP_VERSION__}
      marca={{ nombre: 'Guarnold', url: 'https://guarnold.com.ar' }}
      firmaSrc="/guarnold_firma.png"
      {...props}
    />
  )
}
