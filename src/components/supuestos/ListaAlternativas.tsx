import type { ReactNode } from 'react'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Opciones } from '@/components/campos/Opciones'
import { useApp } from '@/estado/contexto'
import { NOMBRE_LUGAR } from '@/lib/alternativas'
import { resumirSupuesto } from '@/lib/resumir-supuesto'
import type { AlternativaCompra } from '@/motor/cuotas'
import { FormularioAlternativa } from './FormularioAlternativa'

interface Props {
  ids: readonly AlternativaCompra[]
  /** Lo que una pantalla le suma a una alternativa. */
  extra?: Partial<Record<AlternativaCompra, ReactNode>>
}

/** Las tasas de cada alternativa, plegadas: la línea de cada una ya dice lo que tiene cargado. */
export function ListaAlternativas({ ids, extra }: Props) {
  const { datos, cambiar } = useApp()
  return (
    <div className="grid gap-2">
      <Opciones
        etiqueta="Escribir las tasas como"
        valor={datos.tasasComo}
        opciones={[
          { valor: 'tna', texto: 'TNA' },
          { valor: 'mensual', texto: 'Mensual' },
        ]}
        onCambio={(tasasComo) => cambiar((d) => ({ ...d, tasasComo }))}
      />
      <Accordion type="multiple">
        {ids.map((id) => (
          <AccordionItem key={id} value={id} className="last:border-b-0">
            <AccordionTrigger className="gap-2 px-2 text-left">
              <span className="grid min-w-0 flex-1">
                <span>{NOMBRE_LUGAR[id]}</span>
                <span className="text-m3-body-sm text-on-surface-variant tabular-nums">
                  {resumirSupuesto(id, datos.supuestos, datos.tasasComo)}
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="grid gap-4 px-2 pt-1">
              <FormularioAlternativa id={id} />
              {extra?.[id]}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  )
}
