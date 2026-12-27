import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Card } from '@/components/ui/card'

export function ComoSeCalcula() {
  return (
    <Card variant="tonal" className="px-2">
      <Accordion type="single" collapsible>
        <AccordionItem value="como" className="border-b-0">
          <AccordionTrigger className="px-2">Cómo se calcula</AccordionTrigger>
          <AccordionContent className="px-2">
            <ul className="grid max-w-210 list-disc gap-2 pl-5">
              <li>
                Un mes son 30 días. Una tasa mensual equivale a una TNA de mensual × 365 ÷ 30.
              </li>
              <li>La cuenta suma todos los días la TNA ÷ 365 y reinvierte lo ganado.</li>
              <li>
                El plazo fijo y el préstamo pagan cada 30 días. Entre un pago y otro se muestra la
                parte ya ganada del próximo, y por eso las curvas suben parejo.
              </li>
              <li>
                El plazo fijo UVA ajusta el capital por la UVA, suma la tasa y se renueva con todo
                al vencer.
              </li>
              <li>
                El dólar sube el mismo porcentaje cada mes. Cada aporte compra al precio de ese día.
              </li>
              <li>
                El préstamo dura toda la simulación. Cuenta lo que te deben más lo que ya cobraste.
                Desde que hay impago, la deuda vale solo lo que esperás recuperar.
              </li>
              <li>«$ de hoy» descuenta la inflación acumulada hasta cada día.</li>
              <li>
                «US$ de hoy» pasa cada valor a dólares de ese día y descuenta la inflación en
                dólares.
              </li>
              <li>La ganancia es lo que tenés menos todo lo que pusiste.</li>
            </ul>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </Card>
  )
}
