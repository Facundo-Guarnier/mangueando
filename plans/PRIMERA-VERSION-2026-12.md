# Plan — Primera versión de Mangueando

**Fecha:** 2026-12-24
**Alcance:** La primera versión completa: motor de cálculo, simulador de rendimientos y préstamos, calculadora «cuota o efectivo», datos precargados, guardado local y publicación como app instalable. Quedan afuera la cuenta de usuario y lo listado en §9.
**Estado:** Vigente
**Origen:** Pedido del owner y tres rondas de preguntas de opción múltiple (2026-12-24), más una revisión del simulador original, de la matemática de cuotas y de las reglas argentinas vigentes.

## 1. Resumen ejecutivo

1. El simulador de inversiones que hoy es una página HTML suelta pasa a ser una app propia, sin perder funciones, valores de referencia ni pruebas.
2. Se agrega «cuota o efectivo», que responde qué conviene y por cuánto según dónde quedaría la plata.
3. Las dos herramientas comparten motor y supuestos (inflación, tasas, dólar).
4. La inflación y el dólar se precargan desde el BCRA y siempre se pueden editar. Las tasas se cargan a mano.
5. No hay cuenta ni servidor: todo queda en el dispositivo.

La teoría está en [docs/dominio.md](../docs/dominio.md) y [docs/calculos.md](../docs/calculos.md).

## 2. Decisiones cerradas

| # | Decisión | Detalle |
|---|---|---|
| D1 | El veredicto lo define lo que se haría con la plata | Cuenta, plazo fijo u otra alternativa, o dejarla quieta. La inflación va al lado con su propia conclusión, y la app avisa si se contradicen |
| D2 | Compiten todas las alternativas y elige el usuario | Arrancan activas cuenta y plazo fijo. UVA, dólar y préstamo, apagadas |
| D3 | El préstamo aparece en «cuota o efectivo», apagado y con aviso | Es la única alternativa con riesgo de no cobrar |
| D4 | El dólar se carga como variación mensual | Reemplaza al precio final. Cambia resultados: ver [docs/calculos.md](../docs/calculos.md) |
| D5 | Único campo opcional de «cuota o efectivo»: tope de saldo remunerado | Reintegros y cargos quedan para después |
| D6 | Inflación y dólar se precargan del BCRA; las tasas y los topes se cargan a mano | Los precargados son editables, con fecha y funcionan sin conexión. Ajustada el 2026-12-26: antes también se precargaban las tasas |
| D7 | La primera cuota se indica en días | 30 por defecto, con accesos rápidos: hoy, 30 y 45 |
| D8 | Sin margen de empate | Siempre recomienda, y siempre dice por cuánto |
| D9 | Netlify, instalable en el teléfono, fuera de los buscadores | Los escenarios pasan de un dispositivo a otro con un archivo |
| D10 | Tema con selector de color y de modo | Arranca con el modo del sistema |
| D11 | Repo público con licencia MIT | |
| D12 | [TÉCNICA] Stack común de las apps del owner | React, Vite, TypeScript, Tailwind y el registro de UI. Reemplaza la idea inicial de una página sin compilación |
| D13 | [TÉCNICA] La inflación inicial es la esperada a 12 meses, pasada a 30 días | El último dato mensual salta mucho: 2,2% en octubre y 1,5% en noviembre de 2026 |
| D14 | [TÉCNICA] «Cuota o efectivo» calcula la plata necesaria hoy, no usa las curvas del simulador | Las curvas incluyen aportes e interés no cobrable, y con tope de saldo un factor de descuento no alcanza |

## 3. Modelo de datos objetivo

Todo en `localStorage`, en una sola clave con versión, validado al leer:

- **Supuestos** (compartidos): inflación, inflación en dólares, dólar de hoy y su variación, y por alternativa su tasa, tope, plazo y modalidad. Cada valor lleva su origen (inicial, fuente externa o escrito a mano) y su fecha.
- **Simulador**: capital, aporte y su modo, duración, préstamo (sistema, destino, impago), vista y curvas visibles.
- **Cuotas**: precio de contado, cantidad de cuotas, importe o total, días hasta la primera y alternativas activas.
- **Escenarios**: nombre, herramienta, fecha y una copia de sus datos **con los supuestos incluidos**, para que un escenario guardado no cambie de resultado cuando cambian los supuestos.

## 4. Backlog detallado

### Motor

| # | Requisito | Notas |
|---|---|---|
| MOT1 | Tasas y conversiones | Incluye las que hoy viven en la interfaz del simulador original |
| MOT2 | Simulador portado a TypeScript | Mismos resultados, salvo el dólar [D4] |
| MOT3 | Las 17 pruebas originales, portadas | La del dólar se reescribe con la fórmula nueva |
| MOT4 | Comparación con el original en miles de casos al azar | Con semilla fija, para poder repetir un fallo |
| MOT5 | Tasa implícita con estados | Sin tasa, negativa y fuera de rango |
| MOT6 | Plata necesaria hoy, por alternativa y con tope | |
| MOT7 | Veredicto, diferencia, mejor alternativa, equilibrio y descuento mínimo | |
| MOT8 | Tasa mínima del préstamo con resultado explícito | El original responde «ninguna tasa alcanza» también cuando la tasa existe pero supera su tope de búsqueda |
| MOT9 | Cronograma francés estable con tasas y plazos extremos | El original pierde precisión con TNA de 400% o más a 121 cuotas |
| MOT10 | Validación de entradas en el motor | Un dato que falta da un error, no un resultado plausible |

### Simulador

| # | Requisito | Notas |
|---|---|---|
| SIM1 | Las siete series con sus opciones actuales | Cuenta, plazo fijo, UVA, dólar, préstamo con y sin reinvertir, inflación |
| SIM2 | Vistas nominal, pesos de hoy y dólares de hoy; capital o ganancia | |
| SIM3 | Aportes fijos o ajustados por inflación | |
| SIM4 | Cronograma del préstamo con impago | |
| SIM5 | Tasa mínima para no reinvertir, con «Usar» | |
| SIM6 | Tasas como TNA o mensual | |
| SIM7 | Gráfico con curvas que se ocultan y se muestran | |
| SIM8 | Aviso cuando la duración corta un plazo | Hoy una UVA o un plazo fijo sin vencer puede figurar como «Mayor» |

### Cuota o efectivo

| # | Requisito | Notas |
|---|---|---|
| CUO1 | Contado, cuotas por importe o por total, primera cuota | [D7] |
| CUO2 | Veredicto con la diferencia en pesos | [D1] [D8] |
| CUO3 | Tabla de alternativas activas, ordenadas, con la plata necesaria hoy | [D2] [D3] |
| CUO4 | TNA y TEA implícitas, al lado de la inflación y de la mejor alternativa | |
| CUO5 | Control de inflación con el punto de equilibrio marcado | Muestra cómo se invierte la lectura contra la inflación |
| CUO6 | Aviso cuando las dos lecturas se contradicen | [D1] |
| CUO7 | Descuento desde el que conviene el contado | Sirve para negociar |
| CUO8 | Tope de saldo remunerado, plegado | [D5] |

### Datos y guardado

| # | Requisito | Notas |
|---|---|---|
| DAT1 | Precarga de inflación y dólar desde el BCRA | [D6] |
| DAT2 | Un valor escrito a mano no se pisa; se ofrece el dato nuevo | |
| DAT3 | Escenarios con nombre: guardar, abrir, renombrar y eliminar | |
| DAT4 | Exportar e importar en JSON | [D9] |

## 7. UI/UX

### Flujo

- **Cuotas** (pantalla inicial) → toca «Guardar escenario» → escribe el nombre → queda en la lista de escenarios.
- **Cuotas** → toca una alternativa → se abre el detalle de su tasa → cambia la tasa → cambia para las dos herramientas.
- **Simulador** → toca una tarjeta → se oculta o se muestra su curva.
- **Supuestos** → toca «Usar dato actual» → el valor vuelve a la fuente externa y muestra la fecha.

### Estados

| Pantalla | Cargando | Error | Vacío | Datos |
|---|---|---|---|---|
| Cuotas | No bloquea: calcula con el último dato guardado | Aviso chico con la fecha del dato en uso | Sin precio: explica qué cargar y ofrece un ejemplo | Veredicto, tabla y equilibrio |
| Simulador | Igual | Igual | Todas las curvas ocultas: ofrece mostrarlas | Tarjetas, gráfico y cronograma |
| Supuestos | Esqueleto solo en los datos externos | Qué fuente falló, con «Reintentar» | No aplica: siempre hay valores iniciales | Valores con fuente y fecha |
| Escenarios | No aplica: es local | Archivo importado inválido: qué está mal, sin borrar nada | «Todavía no guardaste ninguno» y cómo hacerlo | Lista |

### En el teléfono (390 px)

- El veredicto queda a la vista mientras se editan los campos.
- La tabla de alternativas pasa a tarjetas.
- El cronograma del préstamo se desplaza dentro de su contenedor, no la página.

### Dónde se ve antes de construirla

En el catálogo de la app (`src/stories/`), con los componentes reales y los estados de arriba.

## 8. Preguntas abiertas / decisiones de diseño pendientes

| # | Pregunta | Impacto |
|---|---|---|
| O1 | [TÉCNICA] ¿Con qué se dibujan los gráficos? El registro de UI no trae ninguno. Candidato: Recharts, con menos puntos por curva (10 años son 3.650 días por 7 series) | SIM7 |
| O2 | [TÉCNICA] ¿Los colores de las 7 series se regeneran bien con cada color del selector? El tema dinámico admite colores propios; falta comprobar que se distingan | SIM7, D10 |
| O3 | [TÉCNICA] ¿La API del BCRA responde desde el sitio publicado, con su política de seguridad? Desde Chrome, en local y con esa política, dio 200. Falta repetirlo con el dominio real | DAT1 |
| O4 | Resuelta el 2026-12-26: las tasas se cargan a mano, así que no hay cuenta ni banco por defecto | D6 |
| O5 | ¿Con qué dominio se publica? Postergada el 2026-12-26: se decide al publicar | D9 |

## 9. Fuera de alcance ahora (futuro)

- **Cuenta de usuario y sincronización**: se decide cuando haga falta usar los mismos escenarios en dos dispositivos seguido.
- **Reintegros con tope, sellos y otros cargos**: pueden invertir un resultado; son lo primero a sumar.
- **Fechas de cierre y vencimiento de la tarjeta** para calcular los días hasta la primera cuota.
- **Comparar varios planes** (3, 6 y 12 cuotas) a la vez.
- **Inflación variable mes a mes**, diferencia entre compra y venta del dólar y precios en dólares.

## 10. Secuencia sugerida de implementación

1. Motor: MOT1 a MOT4. Se cierra con los valores de referencia y la comparación contra el original.
2. Motor de cuotas: MOT5 a MOT10, con los casos de [docs/calculos.md](../docs/calculos.md).
3. Guardado (DAT3, DAT4) y shell con las tres rutas.
4. Cuota o efectivo (CUO1 a CUO8).
5. Simulador (SIM1 a SIM8), después de resolver O1 y O2.
6. Datos externos (DAT1, DAT2).
7. App instalable y publicación, después de resolver O3 y O5.

Cada paso baja a una tarea en GuarNote.

## Bitácora de estado

- 2026-12-26: O1 resuelta: Recharts, con un máximo de 180 puntos por curva.
- 2026-12-26: O2 resuelta: los colores de las series son fijos por modo y no salen del tema ([docs/diseno.md](../docs/diseno.md)).
- 2026-12-26: implementado en `dev`: motor, guardado, las tres pantallas, precarga del BCRA y app instalable. Falta publicar (O3 y O5).
