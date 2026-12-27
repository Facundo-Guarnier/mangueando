# Cálculos

Las fórmulas del motor y los casos con los que se prueba. Los conceptos están en [dominio.md](dominio.md).

**Regla de las pruebas**: el valor esperado sale de una fórmula escrita en la prueba. Nunca se copia de la salida del programa.

## Notación

| Símbolo | Qué es |
|---|---|
| `C` | Precio real al contado |
| `A`, `n` | Importe y cantidad de cuotas. Con el total financiado, `A = total ÷ n`, sin redondear |
| `d1` | Días hasta la primera cuota (0 = hoy) |
| `t_k` | Día de la cuota `k`: `d1 + 30 × (k − 1)`, con `k` de 1 a `n` |
| `m` | Inflación cada 30 días |
| `v` | Variación del dólar cada 30 días |

## Tasas

| Conversión | Fórmula |
|---|---|
| TNA → tasa de 30 días (plazo fijo, préstamo) | `r = TNA × 30 ÷ 365` |
| TNA → factor diario (cuenta) | `g = 1 + TNA ÷ 365` |
| TNA de cuenta → tasa efectiva de 30 días | `g^30 − 1` |
| Tasa de 30 días → TNA | `r × 365 ÷ 30` |
| Tasa de 30 días → TEA | `(1 + r)^(365 ÷ 30) − 1` |
| Inflación interanual → 30 días | `(1 + a)^(30 ÷ 365) − 1` |

## Simulador

El original está en [`referencia/`](../referencia/README.md). Se conserva todo salvo el dólar.

- **Cuenta**: cada día `saldo × g`, más el aporte.
- **Plazo fijo**: cada 30 días paga `capital × r`, que se suma al capital (acumulado) o se aparta (no acumulado). Entre pagos se muestra el devengado lineal.
- **UVA**: `base × (1 + m)^(días ÷ 30) × (1 + TNA × días ÷ 365)`. Se renueva al cumplir el plazo.
- **Préstamo**: sistemas francés, alemán y americano. Las cuotas cobradas quedan quietas o se reinvierten.
- **Impago**: desde la cuota elegida, el deudor paga solo interés o nada. El capital pendiente vale el porcentaje que se espera recuperar.
- **Aportes**: cada 30 días, fijos o ajustados por inflación.
- **Vistas**: nominal; pesos de hoy (dividido la inflación acumulada); dólares de hoy (al precio del día y dividido la inflación en dólares).

### Cambio respecto del original: el dólar

Antes se cargaba el precio al final de la simulación y subía en línea recta, así que la misma estimación daba otra devaluación según la duración. Ahora se carga la variación mensual:

```
precio(d) = precio_hoy × (1 + v)^(d ÷ 30)
```

| $100 en dólares, de $1.450 a $1.530 en 90 días | Antes | Ahora (`v` = 1,8063%) |
|---|---|---|
| Día 90 | 105,52 | 105,52 |
| Día 45 | 102,76 | 102,72 |
| Día 360 | 105,52 si se deja el mismo precio final | 123,96 |

### Valores de referencia

Capital 100, 90 días y la configuración inicial del original:

| Cuenta | Plazo fijo | UVA | Dólar | Préstamo reinvertido | Préstamo sin reinvertir | Inflación |
|---|---|---|---|---|---|---|
| 105,05 | 106,81 | 106,38 | 105,52 | 107,74 | 105,98 | 106,12 |

Para el dólar se usa `v = (1530 ÷ 1450)^(1 ÷ 3) − 1`. Además, el motor nuevo se compara con el original en miles de configuraciones al azar. En la serie del dólar se comparan los días 0 y final, donde los dos métodos coinciden si no hay aportes.

## Cuota o efectivo

### Tasa implícita

Es la tasa `i`, cada 30 días, que iguala las cuotas con el contado:

```
C = Σ A ÷ (1 + i)^(t_k ÷ 30)
```

La suma siempre baja cuando sube `i`, así que hay una sola solución o ninguna. El resultado lleva un estado:

| Situación | Resultado |
|---|---|
| `d1 > 0`, o `d1 = 0` con `n ≥ 2` y `C > A` | Hay tasa |
| `n × A < C` | Tasa negativa: las cuotas suman menos que el contado |
| `d1 = 0` y `C ≤ A` | Sin tasa: el primer pago ya cubre el contado. Si `n = 1` y `C = A`, da igual |
| `d1 = 0` y `n = 1` | Sin tasa: es un solo pago hoy, no hay financiamiento |
| TEA mayor a 1.000% | Se muestra «más de 1.000%» |

**El veredicto nunca depende de esta tasa**: sale de la plata necesaria hoy, que siempre existe.

### Plata necesaria hoy

Para cada cuota se decide cuándo entra al instrumento y con cuánto. Los días que no completan un plazo van primero, en la cuenta:

| Instrumento | Días en la cuenta (`s_k`) | Monto que entra al instrumento (`x_k`) |
|---|---|---|
| Quieta | `t_k`, sin interés | `A` |
| Cuenta | `t_k` | `A` |
| Plazo fijo y préstamo | `t_k mod 30` | `A ÷ (1 + r)^⌊t_k ÷ 30⌋` |
| UVA de plazo `T` | `t_k mod T` | `A ÷ [(1 + m)^(T ÷ 30) × (1 + TNA × T ÷ 365)]^⌊t_k ÷ T⌋` |
| Dólar | `0` | `A ÷ (1 + v)^(t_k ÷ 30)` |

Después se retrocede día por día, desde el último `s_k` hasta hoy. En cada día se suman los `x_k` que salen de la cuenta y se descuenta el interés de un día:

```
N = 0
para s desde máx(s_k) hasta 0:
    N += Σ x_k con s_k = s
    si s > 0:
        N = N ÷ g                           si N ≤ tope × g
        N = N − tope × (g − 1)              si N > tope × g
```

Sin tope, `N` es el valor presente de siempre: `Σ x_k ÷ g^s_k`. En «quieta», `g = 1`.

No se usan las curvas del simulador para descontar: incluyen los aportes, y en el plazo fijo y la UVA muestran interés devengado que todavía no se puede cobrar.

### Resultados

| Resultado | Fórmula |
|---|---|
| Veredicto | Cuotas si `N < C`, contado si `N > C` |
| Diferencia, en pesos de hoy | `│C − N│` |
| Mejor alternativa | La de menor `N` entre las activas y «quieta», que compite siempre |
| Tasa equivalente de la alternativa | La tasa implícita con `N` en lugar de `C` |
| Lectura contra la inflación | `N_inflación = Σ A ÷ (1 + m)^(t_k ÷ 30)`, comparado con `C` |
| Inflación de equilibrio | `i`: por encima, las cuotas le ganan a la inflación |
| Descuento desde el que conviene el contado | `1 − N ÷ (n × A)` |

## Casos de prueba

`R = TNA_pf × 30 ÷ 365` y `g = 1 + TNA_cuenta ÷ 365`.

| # | Caso | Valor esperado |
|---|---|---|
| 1 | Una cuota en el día `t` | `i = (A ÷ C)^(30 ÷ t) − 1` |
| 2 | Dos cuotas, `d1 = 30` | `x = (−1 + √(1 + 4C ÷ A)) ÷ 2`, `i = 1 ÷ x − 1` |
| 3 | Dos cuotas, `d1 = 0` | `i = A ÷ (C − A) − 1` |
| 4 | Sin recargo: `A = C ÷ n` | `i = 0`; quieta: `N = C` |
| 5 | `d1 = 0` y `A ≥ C` | Sin tasa, y el veredicto igual sale |
| 6 | Inflación, `d1 = 30` | `A × (1 − (1 + m)^−n) ÷ m` |
| 7 | Cuenta sin tope | `Σ A ÷ g^t_k` |
| 8 | Plazo fijo, `d1 = 30` | `A × (1 − (1 + R)^−n) ÷ R` |
| 9 | Plazo fijo, `d1 = 45` | `Σ A ÷ (1 + R)^k ÷ g^15` |
| 10 | Dólar | `Σ A ÷ (1 + v)^(t_k ÷ 30)` |
| 11 | Cuenta con tope | Simular hacia adelante desde `N`, pagando cada cuota: el saldo final es 0 |
| 12 | Tope mayor que `n × A` | Igual que sin tope |
| 13 | Las lecturas se contradicen: el ejemplo de [dominio.md](dominio.md) | Contado contra la cuenta, cuotas contra la inflación |
| 14 | Subir `m` por encima de `i` | La lectura contra la inflación se invierte y el veredicto con cuenta no cambia |
| 15 | Aportes cargados en el simulador | No cambian ningún resultado de cuotas |
