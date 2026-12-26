import { useState } from 'react'
import { Chip } from '@/components/ui/chip'
import { CampoNumero, type CampoNumeroProps } from './CampoNumero'

interface Props extends CampoNumeroProps {
  atajos: readonly { valor: number; texto: string }[]
}

/** Un número con los valores más usados a un toque. */
export function CampoConAtajos({ atajos, ...campo }: Props) {
  // Tocar un atajo descarta lo que haya escrito, también si era inválido y el valor no cambia.
  const [toques, setToques] = useState(0)
  return (
    <div className="grid gap-2">
      <CampoNumero key={toques} {...campo} />
      <div className="flex flex-wrap gap-2">
        {atajos.map((a) => (
          <Chip
            key={a.valor}
            variant="filter"
            selected={campo.valor === a.valor}
            onClick={() => {
              setToques((n) => n + 1)
              campo.onCambio(a.valor)
            }}
          >
            {a.texto}
          </Chip>
        ))}
      </div>
    </div>
  )
}
