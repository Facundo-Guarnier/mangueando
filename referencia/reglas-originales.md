# Reglas para trabajar en este repositorio

Colección de herramientas caseras (calculadoras, simuladores). Cada una es una carpeta independiente con HTML, CSS y JS sin compilar. El idioma de la interfaz y de los comentarios es español rioplatense.

## Reglas que no se saltean

- **Los cálculos van en `src/calc.js`, sin DOM.** `src/app.js` solo lee campos, llama a `calc.js` y dibuja. Nunca meter una fórmula en `app.js`.
- **Todo cambio de cálculo lleva su prueba** en `test/calc.test.js`, con el valor esperado calculado por una fórmula escrita en la prueba, no copiado de la salida del programa.
- **Correr `npm test` antes de dar un cambio por terminado.** Si falla, no está terminado.
- **Un cambio de interfaz se mira en el navegador**, a 400 px y a 1280 px, en tema claro y oscuro, desplazando hasta el final y probando cada selector que toque el cambio. Una captura de página entera en miniatura no cuenta como revisión.
- **Si un cambio altera resultados que ya existían, decirlo explícitamente** antes de hacerlo, con un ejemplo de antes y después.
- No agregar dependencias ni paso de compilación. La única librería externa es Chart.js por CDN.

## simulador-inversion

- Series, en este orden: 0 cuenta remunerada, 1 plazo fijo, 2 plazo fijo UVA, 3 dólar, 4 préstamo reinvertido, 5 préstamo sin reinvertir, 6 inflación.
- Las tasas se guardan siempre como TNA (fracción anual, base 365). Una tasa mensual equivale a TNA × 30 ÷ 365 y se aplica cada 30 días.
- El plazo fijo y el préstamo pagan cada 30 días. Entre pagos, las series muestran el interés devengado (parte proporcional del próximo pago). En los días múltiplos de 30 no hay devengado pendiente.
- Valores de referencia con la configuración inicial (capital 100, 90 días): 105,05 · 106,81 · 106,38 · 105,52 · 107,74 · 105,98, e inflación 106,12. Si cambian sin querer, algo se rompió.
- Tres vistas: nominal, pesos de hoy (divide por inflación en pesos) y US$ de hoy (pasa a dólares al precio del día y divide por inflación en dólares).
- El panel de resultados es `position: sticky` en pantallas anchas y altas. La sección del préstamo está fuera de esa grilla a propósito, para que el panel no la tape.
- La configuración del usuario se guarda en `localStorage` (clave `sim-config-v4`). Si se agrega un campo, sumarlo a `FIELD_IDS` o `RADIOS` en `app.js`.
