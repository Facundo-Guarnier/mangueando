import { render, screen } from '@testing-library/react'
import { AvisoActualizacion } from '@/components/AvisoActualizacion'

const estado = vi.hoisted(() => ({ hayActualizacion: false, apkObsoleto: false, aplicar: vi.fn() }))

vi.mock('@/hooks/useActualizacionPWA', () => ({
  useActualizacionPWA: () => ({
    hayActualizacion: estado.hayActualizacion,
    aplicar: estado.aplicar,
  }),
}))
vi.mock('@/hooks/useVersionObsoletaNativa', () => ({
  useVersionObsoletaNativa: () => estado.apkObsoleto,
}))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }))

describe('AvisoActualizacion', () => {
  beforeEach(() => {
    estado.hayActualizacion = false
    estado.apkObsoleto = false
    estado.aplicar.mockClear()
  })

  it('sin versión nueva ⊥ renderiza nada', () => {
    const { container } = render(<AvisoActualizacion />)
    expect(container).toBeEmptyDOMElement()
  })

  it('web: diálogo con único botón que aplica la actualización', () => {
    estado.hayActualizacion = true
    render(<AvisoActualizacion />)
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    screen.getByText('actualizacion.accion').click()
    expect(estado.aplicar).toHaveBeenCalledTimes(1)
    expect(screen.getAllByRole('button')).toHaveLength(1)
  })

  describe('APK viejo', () => {
    afterEach(() => vi.unstubAllEnvs())

    it('enlace al release que configuró el workflow, sin botón de aplicar', () => {
      vi.stubEnv('VITE_URL_DESCARGA_APK', 'https://github.com/org/app/releases/latest')
      estado.apkObsoleto = true
      render(<AvisoActualizacion />)
      const enlace = screen.getByRole('link', { name: 'actualizacion.accionApk' })
      expect(enlace).toHaveAttribute('href', 'https://github.com/org/app/releases/latest')
      expect(screen.queryByText('actualizacion.accion')).toBeNull()
    })

    it('sin URL de descarga (build nativo local) manda a la web', () => {
      vi.stubEnv('VITE_URL_DESCARGA_APK', '')
      vi.stubEnv('VITE_SITE_URL', 'https://app.example')
      estado.apkObsoleto = true
      render(<AvisoActualizacion />)
      expect(screen.getByRole('link', { name: 'actualizacion.accionApk' })).toHaveAttribute(
        'href',
        'https://app.example'
      )
    })
  })
})
