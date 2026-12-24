# Anatomía de página: el esqueleto común

Es lo que hace que las apps se vean de la misma familia, así que no se decide pantalla por pantalla. Los componentes del
registro ya traen las medidas y los colores; acá está qué va en cada lugar. Los comentarios del registro citan estas secciones
por número: no renumerarlas.

## 1. Shell con sesión: `app-shell`

Un solo `AppShell` envuelve todas las pantallas con sesión. Ninguna pantalla dibuja navegación, logo ni datos de la cuenta.

| Ventana | Ancho | Navegación |
|---|---|---|
| Compacta | < 600 px | Con 3 destinos o más, barra inferior. Con 1 o 2, barra de marca arriba y los destinos en el menú del avatar |
| Mediana | 600–839 px | Rail de 80 px, fijo |
| Expandida | 840–1199 px | Drawer de 288 px a la izquierda que se colapsa a rail; arranca colapsado |
| Grande | ≥ 1200 px | El mismo drawer; arranca abierto |

600, 840 y 1200 son los únicos cortes de la app: `useClaseVentana` en código, `min-[600px]:` en clases. No se usan `sm:` ni
`md:` para decidir la estructura.

Lo que decide la app:

- **El orden de los destinos.** En la barra inferior entran 5 lugares. La búsqueda global ocupa uno, y si hay cuenta o no
  entran todos, el último es «Más», que abre una hoja con el resto. Con cuenta quedan a la vista los primeros 4 (3 con
  búsqueda): van los más usados.
- **La cuenta.** `cuenta` lleva el correo y la versión. En `accionesCuenta` van primero las propias de la app y **«Cerrar
  sesión» siempre al final**.
- **La búsqueda global**, solo si la app la tiene, por la prop `busqueda`.
- **`claveColapso`**, para recordar si el drawer quedó colapsado.
- **El destino activo y los permisos**: la app calcula `activo` y filtra lo que el usuario no puede ver.

## 2. Encabezado de página: `page-shell`

Toda pantalla con sesión usa `PageShell`, que no va dentro de una card. Es el único encabezado: no se le suma
`top-app-bar`.

- **Título**: solo texto, sin ícono. El nombre del destino o del elemento.
- **Subtítulo**: opcional, una línea con un dato (un conteo, un correo, un estado). No es una explicación.
- **`leading`**: el botón de volver, solo en pantallas de detalle.
- **`actions`**: como máximo un botón, el de la acción principal, y botones de ícono. El resto va en un `dropdown-menu`. En
  compacta, la acción principal de una lista pasa a `fab`.
- **`ancho`**: `normal` (1280 px) para listas, tablas y tableros; `lectura` (840 px) para formularios, configuración y cuenta.
- **`barraInferior`**: va en `true` si el shell muestra la barra inferior (3 destinos o más, contando la búsqueda). Reserva
  el lugar para que no tape el final de la página.

## 3. Cuerpo de página

Debajo del encabezado, en este orden y solo lo que haga falta:

1. **Pestañas** (`tabs`), si la pantalla agrupa contenidos distintos. Son la **única** navegación dentro de una pantalla: no
   se usan menús laterales propios ni anclas.
2. **Filtros**: una fila de `chip` con `variant="filter"`.
3. **Contenido**: una lista o grilla de cards `tonal`, separadas 12 px; o, en ajustes y cuenta, una columna de cards de
   sección, separadas 16 px.

### Card de sección: `card-seccion`

La pieza que más se repite y la que más identifica a la familia: ícono y título, una o dos líneas que dicen qué hace la
sección, el contenido y las acciones al pie.

- **La acción principal de la sección es `tonal`.** El botón relleno queda para la acción principal de toda la pantalla. La
  secundaria es `text`; una destructiva es `text` en `error` y pide confirmación.
- **Un error al guardar o un aviso** va en `mensaje`, con un `alert`.
- **Un estado de la sección** («Activo», «Pendiente») va en `extra`, con un `badge`.
- **Los elementos de adentro** van en `surface-container-highest` o `surface-container`, con esquinas de 8 px y sin borde.
- El título en `primary` es la única excepción a «nada de `primary` en texto corrido».

El resto de las cards usa `card`, con esquinas de 12 px. No se cambia el radio por pantalla.

## 4. Pantallas sin sesión: `pagina-entrada`

Entrar, registrarse, recuperar la contraseña y autorizar usan `PaginaEntrada`, con la misma `Marca` que el shell. El orden es
siempre el mismo: logo y nombre arriba; en la card, título sin ícono, descripción, campos, error general, botón principal
relleno a todo el ancho y enlaces secundarios (`EnlacesEntrada`, con botones `text`).

El error de un campo va en ese campo; en `error` va solo el que no es de ninguno. No hay navegación ni pie de cuenta.

## 5. Pantallas de estado

El error de carga, el vacío, la página que no existe y «sin acceso» usan `estado-error` y `estado-vacio` **dentro del cuerpo**,
con el shell y el encabezado a la vista. Sin sesión, van dentro de `PaginaEntrada`. Nunca un texto suelto en una pantalla en
blanco.

## 6. Lo que identifica a cada app

La semilla, el logo y el nombre, los destinos, el contenido y los colores de su dominio. Nada más. Una app que necesite otra
cosa lo declara en su `docs/diseno.md` con el motivo.
