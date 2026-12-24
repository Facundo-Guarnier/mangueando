# Tema: generarlo y usarlo

El tema es lo único que se diseña por app, y casi todo sale de la semilla. El contrato completo (qué variables son
obligatorias, cuáles opcionales y qué pasa si falta una) está en la guía `registro-de-ui.md`, «El contrato de tema».

## Generar

`tema-m3.json`, en la raíz de la app:

```json
{
  "semilla": "#RRGGBB",
  "salida": "src/styles/tema-m3.css",
  "oscuro": "clase",
  "custom": { "serie-1": "#2A78D6" }
}
```

| Clave | Qué hace |
|---|---|
| `semilla` | El color de la app. Obligatoria |
| `salida` | El CSS generado. Se versiona y **no se edita a mano** |
| `oscuro` | `clase` (por defecto): `.dark` en `<html>`, y **la pone la app**: sin eso queda siempre en claro. `media`: sigue al sistema. `ambos`: los dos |
| `custom` | Colores propios del dominio, además de los cuatro de estado que salen siempre: `info`, `exito`, `advertencia` y `neutro` |
| `colorScheme` | `true` por defecto: los controles nativos y las barras de desplazamiento siguen el modo. Se apaga solo si la app ya los estiliza a mano |

Se genera con `npm run tema:generar` y se controla con `npm run tema:check`, que falla si el CSS quedó viejo y va en el CI. Si la
app no tiene esos scripts: `node .claude/skills/material-you/scripts/generar-tema.mjs`, con `--check` para controlar. Pide
`@material/material-color-utilities` como dependencia de desarrollo.

- **Cuál elegir y qué más hace falta en cada caso**: guía `registro-de-ui.md`, «El modo oscuro».
- **Un selector claro/oscuro** (`selector-tema`) pide `clase` o `ambos`: con `media` no hay forma de forzar el oscuro.
- **`<Toaster oscuro="media">`** si el tema es `media`: por defecto supone `clase`.
- **Si el usuario elige el color de la app**, el ítem `tema-dinamico` genera el mismo tema en el navegador.

La fuente no la genera el script. Va en `src/styles/tipografia.css`, y se importa en `src/main.tsx` antes que `index.css`
(`import '@fontsource-variable/roboto-flex'`):

```css
:root {
  --md-font: 'Roboto Flex Variable', 'Roboto', system-ui, sans-serif;
}
```

Para comprobar que no falta ninguna variable y que los pares de color tienen contraste AA:

```bash
node ../../guarnold-hub/ui-registro/tools/verificar-tema.mjs src/styles/tema-m3.css src/styles/tipografia.css
```

## Qué rol para qué

Los componentes ya traen su color. Esta tabla es para elegir una variante y para lo que dibuja la app.

| Necesito… | Fondo | Texto e íconos |
|---|---|---|
| La acción principal | `primary` | `on-primary` |
| Destacar algo que no es la acción principal; lo seleccionado o activo | `secondary-container` | `on-secondary-container` |
| Destacar con fuerza un elemento propio (avatar, insignia) | `primary-container` | `on-primary-container` |
| Un acento distinto, poco frecuente | `tertiary-container` | `on-tertiary-container` |
| Un error o algo destructivo | `error-container` | `on-error-container` |
| El estado de un elemento propio (`info`, `exito`, `advertencia`, `neutro`). En un `badge`, su variante (`patrones.md`) | `estado-exito-container` | `estado-on-exito-container` |
| Texto secundario, íconos inactivos | — | `on-surface-variant` |
| El borde de un control / una línea divisoria | — | `outline` / `outline-variant` |

- Cada nombre es una clase: `bg-secondary-container`, `text-on-surface-variant`. En CSS a mano,
  `var(--md-sys-color-secondary-container)`. Los de estado llevan `estado-` solo en la clase; la variable es
  `--md-sys-color-exito`.
- **Un color de `custom` no tiene clase** (salvo `violeta` y `naranja`, que siguen la forma de los de estado). Se usa por su
  variable: `var(--md-sys-color-serie-1)`.
- **`primary` no va en texto corrido.** Es para enlaces, íconos activos y botones de texto.

## Superficies: la escalera de tonos

Cada contenedor se apoya en uno más bajo que él, y así se distingue sin borde:

| Elemento | Superficie |
|---|---|
| Fondo de la página | `surface` |
| Card sobre la página (`card` `tonal`, `card-seccion`) | `surface-container-high` |
| Card o elemento dentro de un grupo que ya tiene fondo | `surface-container-highest` (`card` `filled`) |

Si dos niveles seguidos quedan del mismo tono, se sube el de adentro o se baja el de afuera.

## Tipografía y forma en lo que dibuja la app

| Uso | Clase |
|---|---|
| Título de una `card` | `CardTitle`, sin `className`: ya trae `text-m3-title-md` |
| Título de un grupo, o de un elemento dentro de una card | `text-m3-title-md` / `text-m3-title-sm` |
| Texto corrido / texto de apoyo | `text-m3-body-md` / `text-m3-body-sm` |
| Una cifra grande | `text-m3-headline-md` |

El texto secundario baja de rol (`on-surface-variant`), no de tamaño. El tamaño de la raíz (`html`) no se toca: la escala está
en `rem`.

**Los radios de Tailwind están corridos** para seguir la escala de Material: `rounded-sm` 4 px, `rounded-md` 8, `rounded-lg` 12
(cards), `rounded-xl` 16 y `rounded-2xl` 28 (diálogos).

**Un bloque que aparece dos veces pasa a ser un componente** de la app, con sus clases adentro. Copiado, cada copia cambia por
su lado.

## Movimiento y sombra en lo que dibuja la app

Los componentes ya traen los suyos, y `state-layer` anima solo. Para lo demás, la propiedad que cambia nombrada en la
transición (`transition-colors`, `transition-[width]`), con una duración y una curva:

| Caso | Clases |
|---|---|
| Cambia un color, un ícono o una sombra | `duration-m3-short ease-m3-standard` (200 ms) |
| Algo se despliega, crece o se corre | `duration-m3-medium ease-m3-standard` (300 ms) |
| Algo entra / sale de la pantalla | `duration-m3-medium` con `ease-m3-emphasized-decelerate` / `ease-m3-emphasized-accelerate` |
| Cambia la pantalla entera | `duration-m3-long ease-m3-emphasized` (500 ms) |

Con «reducir movimiento» activado en el sistema, el estilo base ya las anula: no hace falta `motion-reduce:`.

| Sombra | Dónde |
|---|---|
| Ninguna | Casi todo: la jerarquía la da el tono de la superficie |
| `shadow-m3-1` | Una card `elevated`, sobre un fondo donde el tono no alcanza |
| `shadow-m3-2` | Lo que se abre encima del contenido: un menú, un panel |
| `shadow-m3-3` | Lo que flota siempre o bloquea la pantalla: FAB, diálogo, aviso |
| `shadow-m3-4` | El hover de algo que ya está en 3. `shadow-m3-5` no se usa |

Nunca las de Tailwind (`shadow-md`, `duration-200`, `ease-in-out`): no siguen el tema.

## Estados de un elemento propio

Antes de dibujarlo, ver si alcanza con una pieza que ya los trae: `list-item` con `asChild` para una fila que abre algo, `button`
o `icon-button` para una acción. Si no alcanza, el elemento es un `<button>` o un `<a>`, nunca un `<div>` con `onClick`, y lleva:

| Estado | Clases |
|---|---|
| Hover, foco y presionado | `state-layer` |
| Anillo de foco | `focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary` |
| Deshabilitado (38 %) | `disabled:pointer-events-none disabled:opacity-(--md-disabled-content)` |
| Zona tocable de 48 px | `min-h-12`; si se ve de 40, `after:absolute after:-inset-1` |

```tsx
<button
  type="button"
  className={cn(
    cardVariants({ variant: 'tonal' }),
    'state-layer w-full p-4 text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary'
  )}
>
```

- La capa de estado usa el color del texto del elemento, así que sirve sobre cualquier superficie. No se suma otro `hover:bg-…`.
- Adentro no va otro control: un botón dentro de un botón no es HTML válido. Si la tarjeta tiene acciones, se hace clickeable el
  título y no la tarjeta entera.
- Lo que aparece al pasar el mouse se oculta con `can-hover:`, para que en el teléfono quede a la vista.

## Una app con `fundaciones-m3.css`

Es el archivo que repartía la versión anterior de esta skill, con la tipografía, las formas y la capa de estado. El estilo base
del registro define lo mismo, salvo `--md-font`.

- **Con el registro instalado, sobra.** Pasar `--md-font` a `src/styles/tipografia.css`, cambiar el import y borrar el archivo.
  Revisar que no lo nombren la configuración, los tests ni los verificadores de la app. Mientras siga, se importa con
  `layer(base)` y antes de `estilo-base.css`; sin capa, le gana a las utilidades del registro.
- **Sin el registro, se queda** hasta la migración: es lo que le da forma a la app.
