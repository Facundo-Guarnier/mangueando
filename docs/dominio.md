# Dominio

Qué modela la app, con qué supuestos y de dónde salen los datos. Las fórmulas están en [calculos.md](calculos.md).

## Las dos preguntas que responde

1. **Simulador**: si pongo esta plata en cada alternativa, ¿cuánto tengo al final?
2. **Cuota o efectivo**: tengo la plata para pagar al contado, ¿me conviene pagar en cuotas y poner esa plata a trabajar mientras tanto?

La segunda **supone que la plata del contado está disponible**. Si no lo está, la pregunta es otra (cuánto cuesta financiarse), y para eso sirve la tasa implícita, no el veredicto.

## Cómo se decide «cuota o efectivo»

El veredicto compara el precio de contado con **la plata que hace falta apartar hoy para pagar todas las cuotas**, según dónde se la guarde. Si alcanza con menos que el contado, convienen las cuotas, y la diferencia es lo que se gana.

Hay dos lecturas, y pueden contradecirse:

| Lectura | Pregunta que responde | Papel |
|---|---|---|
| Contra la alternativa elegida | ¿Con qué opción me queda más plata? | **Define el veredicto** |
| Contra la inflación | ¿Las cuotas se licúan más rápido que el recargo que pago? | Va al lado, con su propia conclusión |

La inflación no define el veredicto porque no es un rendimiento que se pueda cobrar: si la plata queda quieta, pagar $105.000 en cuotas algo que vale $100.000 deja $5.000 menos, aunque la inflación sea alta. Cuando las dos lecturas no coinciden, la app lo dice.

**Ejemplo.** 12 cuotas de $83.333,33 contra $885.000 al contado, primera cuota a 30 días, inflación del 2% mensual:

| Dónde queda la plata | Hay que apartar hoy | Conviene | Por |
|---|---|---|---|
| Quieta | $1.000.000 | Contado | $115.000 |
| Cuenta al 20% TNA | $900.134 | Contado | $15.134 |
| Plazo fijo al 27% TNA | $869.532 | Cuotas | $15.468 |
| *(contra la inflación)* | $881.278 | Cuotas | $3.722 |

**Cuotas «sin interés» con precio de lista inflado**: no es un caso aparte. Si pagando hoy te cobran menos que la suma de las cuotas, la diferencia es interés, y la tasa implícita lo muestra. Por eso la app pide el **precio real al contado** (lo que te cobran hoy, con descuento incluido) y no el de lista.

## Alternativas

El usuario elige cuáles compiten. La mejor es la que exige apartar menos plata.

| Alternativa | Cómo rinde | Cuándo se puede retirar | En «cuota o efectivo» |
|---|---|---|---|
| Quieta | No rinde | Siempre | Siempre visible, como piso |
| Cuenta remunerada | Interés diario, con tope de saldo opcional | Cualquier día | Activa |
| Plazo fijo | Interés cada 30 días | Al vencimiento, cada 30 días | Activa |
| Plazo fijo UVA | Ajuste por UVA más una tasa | Al vencimiento: 90, 180 o 365 días | Apagada |
| Dólar | Variación mensual estimada | Cualquier día | Apagada: depende de un pronóstico |
| Préstamo a otra persona | Tasa pactada, cuotas cada 30 días | Según las cuotas | Apagada, y avisa que hay riesgo de no cobrar |

Los días que no completan un plazo quedan en la cuenta remunerada.

**Tope de saldo remunerado**: varias cuentas pagan interés solo hasta cierto saldo, y el excedente no rinde. Cambia el resultado en compras grandes: para pagar 12 cuotas de $250.000 con una cuenta al 20% TNA hay que apartar $2.700.403 sin tope, y $2.828.403 con tope de $1.000.000.

## Convenciones

- El mes son **30 días**. No se usan fechas de calendario.
- Las tasas se guardan como **TNA** (fracción anual, base 365). La tasa de un período de 30 días es TNA × 30 ÷ 365.
- La inflación y la variación del dólar se cargan por mes de 30 días y se suponen constantes.
- Las tasas se comparan por **tasa efectiva de 30 días**. Dos TNA no son comparables si una capitaliza a diario y la otra cada 30 días.
- Para anualizar se usa siempre el exponente 365 ÷ 30, también con la inflación. Con 12 meses para una y 365 ÷ 30 para la otra, la comparación puede salir al revés.
- **No hay margen de empate**: la app recomienda aunque la diferencia sea chica, y siempre muestra de cuánto es. Solo dice «da igual» si es menor a un centavo.

## Datos externos

Todos son opcionales y editables. La app muestra la fecha de cada dato y funciona sin conexión con el último guardado.

| Dato | Fuente | Detalle |
|---|---|---|
| Inflación esperada (valor inicial de la inflación) | BCRA, variable 29 | Mediana a 12 meses del relevamiento de expectativas. Es interanual: se pasa a 30 días |
| Inflación del último mes (referencia) | BCRA, variable 27 | |
| Tasa de plazo fijo promedio | BCRA, variable 12 | Depósitos a 30 días |
| Dólar minorista | BCRA, variable 4 | Promedio vendedor |
| Tasa y tope de cada cuenta | ArgentinaDatos, `/v1/finanzas/fci/otros/ultimo` | `tna` en fracción. **`tope: 0` significa sin tope** |
| Tasa de plazo fijo por banco | ArgentinaDatos, `/v1/finanzas/tasas/plazoFijo` | `tnaClientes` y el detalle por plazo |

- BCRA: `https://api.bcra.gob.ar/estadisticas/v4.0/monetarias`. Sin clave.
- ArgentinaDatos: `https://api.argentinadatos.com`. Sin clave. Es de un tercero, sin garantía de servicio.
- Las dos respondieron con `Access-Control-Allow-Origin: *` el 2026-12-24, y un `fetch` desde Chrome con la política de seguridad de `public/_headers` dio 200 en las dos.

## Reglas argentinas que afectan el modelo

Relevadas el 2026-12-24. Antes de escribir una frase legal en la app, se revisa la norma vigente.

- El plazo fijo en pesos tiene un mínimo de 30 días y el UVA de 90, según el [texto ordenado del BCRA sobre depósitos a plazo](https://www.bcra.gob.ar/archivos/Pdfs/Texord/t-depinv.pdf).
- Con tarjeta, la primera cuota se paga cuando vence el primer resumen que cierra después de la compra. Comprar antes o después del cierre la mueve alrededor de un mes, y eso puede cambiar el veredicto.
- El costo financiero que informa el comercio puede no coincidir con la tasa que calcula la app. La app calcula siempre desde los importes.

## Fuera del modelo por ahora

Reintegros con tope, sellos y otros cargos, anticipos, inflación variable mes a mes, diferencia entre compra y venta del dólar, precios en dólares y comparación de varios planes a la vez.
