# Patrones de pantalla

## Qué pieza usar

Los nombres son los ítems del registro. Sus variantes y medidas están en el catálogo.

| Necesito… | Pieza |
|---|---|
| La acción principal de la pantalla | `button` relleno (la variante por defecto). **Uno por pantalla** |
| Una acción importante que no es la principal, o la de una sección | `button` `tonal` |
| Cancelar o una acción secundaria | `button` `text` |
| Una acción que se entiende por su ícono | `icon-button`, siempre con `aria-label` |
| La acción principal de una lista en el teléfono | `fab` |
| Las acciones de un elemento | `dropdown-menu`; la destructiva al final, en `error`. En una fila de `data-table`, la columna lleva `acciones: true` |
| Confirmar algo que no se deshace | `dialogo-confirmar` con `destructivo` |
| Una tarea corta sin salir de la pantalla | `dialog`; en el teléfono, si es larga, `variant="fullscreen"` |
| Opciones o detalle secundario en el teléfono | `sheet` con `side="bottom"` |
| Un panel chico pegado a su botón: un campo, un detalle | `popover`. Una lista de acciones es `dropdown-menu` |
| Avisar que algo se hizo | `sonner` |
| Un aviso que tiene que quedar a la vista | `alert` |
| Una lista para recorrer y abrir | `list-item`, o `card` si cada elemento tiene varios datos. Si además lleva un menú, ver abajo |
| Comparar datos por columna, buscar o filtrar | `data-table` |
| Una cifra con su tendencia | `card-cifra` |
| El estado de un elemento («Activo») | `badge` con la variante del estado: `info`, `exito`, `advertencia` o `error`. Uno sin color propio («Borrador») va en `outline` |
| Filtrar una lista | `chip` con `variant="filter"` |
| Elegir entre 2 y 5 opciones a la vista | `toggle-group` segmentado; en un formulario, `radio-group` |
| Elegir entre más opciones | `select` |
| Prender o apagar algo que se aplica al instante | `switch`. Si se aplica al enviar un formulario, `checkbox` |
| Un texto con etiqueta | `campo`, nunca `input` suelto |
| Una fecha o una hora | `campo` con `type="date"`, `"time"` o `"datetime-local"`: abre el selector del navegador. El registro no trae calendario |
| Decir qué hace un ícono, o mostrar entero un texto cortado | `tooltip`, con `TooltipProvider` una vez en la raíz de la app. No se abre al tocar: nada que haga falta puede estar solo ahí, y no reemplaza al `aria-label` |
| Separar grupos | Primero espacio (24 px). Si no alcanza, `separator`; adentro de un menú, `DropdownMenuSeparator` |

La misma cosa lleva la misma pieza y la misma variante en toda la app.

**Un `list-item` que se toca no lleva un menú en `trailing`.** Con `onClick` o `asChild` la fila entera es un `<button>` o un
enlace, y adentro no va otro control. Si cada elemento se abre y además tiene acciones, el `list-item` va sin `onClick` ni
`asChild`, con el enlace en `headline` y el menú en `trailing`.

**Una app con el registro en `ui-v0.1.3` o anterior** (lo dice su `registro.lock.json`) todavía no tiene parte de esto. Lo
primero es proponer la actualización; hasta entonces:

| Falta | Mientras tanto |
|---|---|
| Tamaño y separación del ícono en `dropdown-menu` | `className="gap-3 [&_svg]:size-5"` en cada ítem con ícono |
| Variantes de estado de `badge` | `className="bg-estado-exito-container text-estado-on-exito-container"`, en un solo componente de la app |
| `acciones` en `data-table`, el foco al confirmar desde un menú y el aviso sobre la barra | Guía `registro-de-ui.md`, «Lo que pone la app» |
| `popover` | `dialog`, o `sheet` en el teléfono |
| El corte de `page-shell` en 600 px | En su `className`, `max-[599px]:` en lugar de `max-[600px]:`: con otro corte no reemplaza al del componente |

## Tipos de pantalla

### Lista

Encabezado, filtros, y la lista o la grilla. La acción principal va en el encabezado desde 600 px (con
`max-[600px]:hidden`) y como `fab` en compacta: a 16 px del borde derecho y 16 px por encima de la barra inferior. El registro no lo
ubica:

```tsx
<Fab data-flotante="compacto" className="fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+6rem)] z-20 min-[600px]:hidden teclado:hidden" … />
```

La variante `teclado:` necesita que la app publique `data-teclado` en `<html>` (guía, «El teclado en pantalla»): sin eso, ni el
botón ni la barra inferior se ocultan al escribir.

Sin barra inferior, `1rem` en lugar de `6rem`.

**`data-flotante="compacto"` le hace lugar**: `page-shell` deja libre el final de la página y el aviso de `sonner` queda por encima.
Sin la marca, el botón tapa lo último: en una `data-table`, el «Siguiente» del paginador, y tocarlo abre «Crear». `compacto` vale
hasta 600 px; un botón que se ve en todos los anchos lleva `"true"`. Es para un `fab` de 56 px, no para el `lg`.

Con el registro en `ui-v0.1.4` o anterior la marca no existe. La pantalla suma el lugar a mano, `5.5rem` si no hay barra inferior:

```tsx
<PageShell barraInferior className="max-[600px]:pb-[calc(env(safe-area-inset-bottom)+10.5rem)]" … >
```

Las columnas de la grilla salen del contenido, no al revés: una en compacta y las que entren sin cortar textos en las demás.

### Detalle

`PageShell` con el botón de volver y las acciones del elemento; «Eliminar» va en el menú, no a la vista. El contenido va en
secciones separadas 24 px. Desde 840 px puede ir al lado de la lista.

### Formulario

`PageShell` con `ancho="lectura"` y los campos en una columna, separados 16 px, con 24 px entre grupos. En `select`,
`textarea` y los demás controles la etiqueta también va arriba: `label` enlazada con `htmlFor`, y el apoyo o el error debajo,
enlazado con `aria-describedby`, igual que en `campo`.

- Los botones van al final, alineados a la derecha: «Cancelar» en `text` y después el principal, relleno.
- Se valida al salir del campo y al enviar. El error va **en el campo** y dice cómo corregirlo.
- Mientras se guarda, el botón queda deshabilitado con un `Spinner` (ítem `circular-progress`). Si falla, el
  formulario conserva lo escrito.

### Panel

Grilla de `card-cifra` arriba y los gráficos debajo, con cards del mismo alto por fila.

- El nivel (bien, advertencia, crítico) se dice con ícono y texto, nunca solo con color.
- Gráficos: hasta 3 series con `primary`, `tertiary` y `secondary`. Con más, declararlas como `custom` (`tema.md`). La misma
  entidad lleva el mismo color en todas las vistas.

### Ajustes y cuenta

`PageShell` con `ancho="lectura"` y una columna de `card-seccion`; con grupos distintos, pestañas arriba. Un `switch` se
aplica al instante; un formulario tiene su botón al pie de la card.

## Los cuatro estados de una consulta

Se preguntan siempre en este orden: **cargando, error, vacío, datos**. El error va antes que el vacío, porque una consulta que
falló también deja la lista vacía. La navegación queda a la vista en los cuatro.

| Estado | Pieza | Qué cuidar |
|---|---|---|
| Cargando | `esqueleto-lista` | La misma forma que el contenido, para que la página no salte. En una recarga se dejan los datos |
| Error | `estado-error` | Clasificar la causa: «Reintentar» solo aparece si puede funcionar |
| Vacío | `estado-vacio` | Decir qué falta y ofrecer la acción que lo llena |
| Datos | La pantalla | |

`data-table` ya trae los cuatro, y suma «sin resultados para estos filtros».

## Avisos

| Situación | Cómo |
|---|---|
| Se completó una acción | `sonner`, con «Deshacer» si se puede |
| Falló guardar un formulario o una sección | `alert` arriba de los botones |
| Falló una acción sin formulario (un menú, un interruptor) | `sonner` con «Reintentar», y el control vuelve a su valor |
| Falló la carga | `estado-error` en la pantalla, nunca un aviso que se va |
| Proceso largo | `progress`, con el avance si se conoce |

En el teléfono el aviso va **por encima de la barra inferior y del FAB**. Sobre la barra se ubica solo; si la app usa `fab`,
`<Toaster>` lleva `mobileOffset={{ bottom: 'calc(env(safe-area-inset-bottom) + 10.5rem)' }}`.

## Textos

- **Castellano rioplatense, con voseo**, como los textos que ya traen los componentes: «Volvé a intentar», «Podés
  reintentar».
- **Botones en infinitivo y con el verbo de lo que hacen**: «Guardar», «Crear tarea», «Eliminar». Nunca «Aceptar» ni «OK».
- **Mayúscula solo al principio**, sin signos de exclamación.
- **Una sola palabra para cada cosa** en toda la app: si es «Eliminar» en una pantalla, no es «Borrar» en otra.
- **Una confirmación nombra el elemento** («¿Eliminar «Informe de mayo»?») y dice qué se pierde.
- **Un error dice qué pasó, si se perdió algo y qué hacer**, sin códigos ni términos técnicos a la vista.
