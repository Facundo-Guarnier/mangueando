---
name: material-you
description: Tema Material 3 (Material You) y composición de pantallas para que todas las apps del owner se vean de la misma familia, con el mismo esqueleto y distinta semilla y logo. Genera los colores desde una semilla y dice cómo armar cada pantalla con los componentes del registro de UI. Usar cuando se pide «Material You», «Material 3», «MD3», «como las apps de Google» o «como Flutter», en una app nueva o existente; y, si `docs/diseno.md` del repo lo tiene en «sí», cuando se crea, rediseña o revisa una pantalla, se cambia la semilla o se audita o unifica el diseño. No usar si ahí dice «no» o «a decidir» y el owner no pidió Material You, ni con la marca de un cliente u otro sistema de diseño, ni para solo instalar o actualizar componentes (guía `registro-de-ui.md`), ni para lógica, datos o permisos, ni para webviews de VS Code.
---

# Material You: tema y composición

Abrir dos apps del owner se tiene que sentir como abrir Gmail y Drive: se nota que son de la misma familia, aunque cada una
tenga su color, su logo y su contenido.

| Cambia en cada app | Es igual en todas |
|---|---|
| La semilla (`tema-m3.json`) | Fuente (Roboto Flex), escala tipográfica, formas, sombras y movimiento |
| El logo y el nombre | Shell, encabezado, card de sección, pantallas de entrada y de estado |
| Los destinos y el contenido | Dónde están la cuenta, «Cerrar sesión» y la versión |
| Los colores propios de su dominio (`custom`) | Cómo se ven carga, error, vacío y datos |

## Antes de empezar

Leer `docs/diseno.md` del repo:

- **«Material You: sí»**: seguir.
- **«no», «a decidir» o sin el archivo**: manda el diseño propio del repo y esta skill no se aplica. La excepción es que el
  owner haya pedido Material You para esa app: entonces se actualizan las líneas «Tema» y «Material You» y se sigue.

## Dónde está cada cosa

| Qué | Dónde | Quién manda |
|---|---|---|
| Medidas, variantes, estados y accesibilidad de un componente | El registro de UI: su story y el comentario de cabecera de su archivo | El registro |
| Instalar, actualizar o adaptar un componente, y las trampas | `guarnold-hub/base-proyectos/docs/guides/registro-de-ui.md` | La guía |
| El color, y qué rol usar para qué | `scripts/generar-tema.mjs` y `references/tema.md` | Esta skill |
| Cómo se compone una pantalla y qué pieza va en cada caso | `references/anatomia.md` y `references/patrones.md` | Esta skill |
| Lo propio de la app (semilla, modo oscuro, excepciones) | `docs/diseno.md` del repo | El owner |

**Para ver un componente**: `npm run dev` en `guarnold-hub/ui-registro` abre el catálogo en el puerto 61002, con cada ítem en
sus variantes, tema y modo. La primera vez pide `npm install` en esa carpeta. La fuente de cada story está en `ui-registro/registry/components/`, en los `*.stories.tsx`. Sin el
checkout del hub, el archivo instalado en `src/components/` documenta lo mismo en su cabecera.

Las medidas de un componente no se copian a esta skill ni a los docs de la app: se desactualizan.

## Reglas

1. **Los componentes salen del registro.** No se escribe un botón, un campo, un diálogo ni un shell propio, y no se copia
   uno de shadcn ni de otra galería. Si falta, ver «Falta un componente».
2. **Una pantalla compone, no define estilos.** Le tocan la disposición (grilla, separación, orden) y elegir la variante. Si
   una pantalla necesita retocar un componente con `className`, casi siempre eligió mal la variante o la pieza.
3. **Solo roles de color**, y cada fondo con su `on-`: `bg-primary text-on-primary`. Nunca un hex, un `rgb()` ni la paleta de
   Tailwind (`gray-800`, `white`). Los alias de shadcn (`bg-card`, `text-muted-foreground`) no existen: no generan CSS.
4. **Solo la escala tipográfica** (`text-m3-*`): nunca un tamaño, un peso o un interlineado sueltos.
5. **La jerarquía la da el tono de la superficie**, no un borde ni una sombra (`references/tema.md`).
6. **La misma anatomía en todas las pantallas**: `AppShell`, `PageShell`, `CardSeccion` y `PaginaEntrada`.
7. **La etiqueta va arriba en todos los campos.** La flotante de Material 3 (`flotante` en `campo`) no se usa.
8. **Claro y oscuro los resuelve el tema**: ningún `dark:` ni lógica por modo en un componente.
9. **Íconos de `lucide-react`**, una sola familia por app. El tamaño y la separación los pone el componente.
10. **Roboto Flex**, instalada con npm (`@fontsource-variable/roboto-flex`), nunca por CDN.
11. **Espaciado en la grilla de 4 px.**
12. **Todo lo que se toca reacciona.** Las piezas del registro ya traen hover, foco, presionado y deshabilitado. Lo clickeable
    que dibuja la app (la tarjeta de un pedido) los lleva también, con las clases de `references/tema.md`, «Estados de un
    elemento propio». Nunca un color de hover a mano.

## App nueva

Si se creó con `nuevo-proyecto --tema material-you`, seguir las secciones 8 y 9 de su `SETUP.md`: instalan el registro, la
fuente y el tema. Si nació con otro tema, seguir «Pasar una app a Material You» de la guía. Después:

1. Si no hay semilla, elegirla con el owner: es la única decisión estética de la app.
2. Armar el shell con `app-shell` y, si tiene pantallas sin sesión, `pagina-entrada`. Los dos reciben el mismo objeto
   `Marca` (logo y nombre), definido una sola vez.
3. Armar las pantallas con el flujo de abajo.

## App existente

**Ya usa el registro**: cada pantalla sigue el flujo de abajo. Si el pedido es unificar o revisar toda la app, empezar por
`references/auditoria.md`.

**Todavía no usa el registro**: adoptarlo cambia el stack (React 19, Tailwind 4) y todas las pantallas. Es una tarea propia,
con su plan y aprobada por el owner; no se hace de paso dentro de otro cambio.

- **Si el pedido es adoptarlo**: auditar primero, y después migrar en el orden de `references/auditoria.md` §5.
- **Si el pedido es otra cosa** (una pantalla, un arreglo): usar las primitivas que la app ya tiene, sin sumar otras.
  La composición (`anatomia.md`, `patrones.md`) y los roles valen igual: en CSS a mano,
  `var(--md-sys-color-<rol>)`. Con Tailwind 3 valen los nombres del `tailwind.config` de la app, no los de la regla 3: con el
  mapeo que repartía la versión anterior de esta skill, `text-on-primary` es `text-primary-foreground`,
  `text-on-primary-container` es `text-primary-on-container` y `bg-surface` es `bg-surface-base`. Una clase que no está en el
  mapeo no da error: no genera CSS. Avisar en el informe que la app no usa el registro.

En ninguno de los casos se quita funcionalidad. Si una pieza del registro obliga a perder una opción, un estado o un dato, se
le pregunta al owner. Los textos y los nombres accesibles se conservan: los tests e2e buscan por ellos.

## Diseñar o modificar una pantalla

1. Ubicarla en un patrón de `references/patrones.md` (lista, detalle, formulario, panel, ajustes) y leer
   `references/anatomia.md`.
2. Elegir las piezas con la tabla «Qué pieza usar» de `patrones.md`. Instalar las que falten con el comando de la guía.
3. Resolver los cuatro estados de cada consulta: cargando, error, vacío y datos.
4. Mirarla en el navegador a 390 y a 1280 px, en claro y en oscuro (los modos que tenga la app), y recorrerla con el teclado.

## Falta un componente

En este orden:

1. **Buscarlo en el catálogo con otro nombre o como variante.** Una hoja inferior es `sheet` con `side="bottom"`; un botón
   segmentado, `toggle-group`; una confirmación, `dialogo-confirmar`.
2. **Componerlo con ítems que ya están**, si es algo del dominio de la app (la tarjeta de un pedido). Es código de la app, va
   fuera del lock y usa solo roles del tema.
3. **Le serviría a más de una app**: va primero al registro, sale con un tag nuevo y la app lo instala. Desde la app no se
   edita el registro: se deja la propuesta como tarea.
4. **Es un ajuste que solo sirve acá**: se edita la copia y se declara `adaptado` con su motivo (guía, «Regla de cambio»).

En el informe se dice cuál de los casos fue.

## Cambiar la semilla

Editar `tema-m3.json`, correr `npm run tema:generar` y `npm run tema:check`, y commitear juntos el JSON y el CSS. Después,
`verificar-tema` (`references/tema.md`) y mirar las pantallas en los dos modos. Actualizar la semilla en `docs/diseno.md`.

## Archivos

| Archivo | Qué tiene | Cuándo leerlo |
|---|---|---|
| `references/anatomia.md` | El esqueleto común: shell, encabezado, cuerpo, card de sección, entrada, estados | Antes de tocar cualquier pantalla |
| `references/patrones.md` | Qué pieza usar, tipos de pantalla, avisos, formularios y textos | Al armar o revisar una pantalla |
| `references/tema.md` | El generador, sus opciones, qué rol o superficie va en cada caso y los estados, el movimiento y la sombra de un elemento propio | Al generar el tema, elegir un color o dibujar algo que no trae el registro |
| `references/auditoria.md` | Búsquedas, revisión visual, informe y orden de migración | Al auditar, unificar o migrar una app |
| `scripts/generar-tema.mjs` | Genera el CSS del tema desde `tema-m3.json` | Se corre, no se lee |

## Límites

- **Excepciones**: si una app necesita apartarse de algo (otra fuente, otra estructura), se declara en su `docs/diseno.md` con
  el motivo. Si sirve para más de una app, se cambia esta skill o el registro.
- **Webviews de VS Code**: siguen el tema del editor, no este.
