# Diseño de la app

Cada app tiene su propio diseño y se define acá. No se impone uno común, y el agente no toca la
estética sin que el owner lo pida. Completar cada `[COMPLETAR POR PROYECTO]` al arrancar la app.

**El stack es común; el diseño de cada app es su tema.** Los componentes salen del registro de UI del hub
(`guarnold-hub/base-proyectos/docs/guides/registro-de-ui.md`) y no traen colores, tipografía ni formas propias: los toman de
las variables del tema. Lo que se decide acá son esos valores y las reglas de esta app, no la librería.

## Tema

**Tema: Material You (semilla #0E9F9A)**

**Material You: sí**

La segunda línea sale de la primera y es la que mira la skill `material-you`: las dos se cambian juntas.

- **Material You** (sí): colores de Material 3 generados desde la semilla de `tema-m3.json` (`npm run tema:generar` escribe
  `src/styles/tema-m3.css`, que no se edita). Es el único caso en que se usa la skill `material-you`.
- **Propio** (no): los valores se escriben a mano en `src/styles/tema.css`, según la línea de diseño de abajo. La skill no se
  instala.
- **A decidir**: se trata como «propio», con el tema neutro de la plantilla, hasta que el owner decida.

La semilla es la inicial: el usuario puede elegir otro color desde el selector de tema.

## Línea de diseño

Una herramienta de plata que se entiende de un vistazo: primero la respuesta y por cuánto, después los números que la explican.
Tono informal en el nombre, sobrio en los datos.

## Decisiones

| Aspecto | Decisión |
|---|---|
| Modo claro / oscuro | Ambos con selector. Arranca siguiendo al sistema |
| Mobile o desktop primero | Mobile: la decisión suele tomarse en el momento de la compra |
| Paleta | Semilla `#0E9F9A` (verde azulado) y selector con otros colores |
| Tipografía | Roboto Flex |
| Navegación | Tres destinos: Cuotas, Simulador y Supuestos. Barra inferior en el teléfono; rail o drawer desde 600 px |

## Reglas propias

- **La respuesta va arriba y con texto**: «Conviene en cuotas: te quedan $15.468». El color y el ícono acompañan, nunca reemplazan.
- **Verde y rojo son para ganancia y pérdida** (`exito` y `error`), y siempre con signo. La semilla no se usa para eso.
- **Cada serie tiene su color fijo** en todas las vistas, y además se la nombra. La inflación va en línea punteada.
- **Los números usan cifras de ancho fijo** (`tabular-nums`) y formato `es-AR`: `$ 1.234,56`. Se acepta coma o punto al escribir.
- **Un dato precargado muestra su fuente y su fecha.** Uno editado a mano se distingue y se puede volver atrás.
- **Un campo inválido se marca y no se calcula** con un valor inventado: se conserva el último resultado válido y se dice qué falta.
- **La cuenta de usuario no existe**: el shell va sin menú de cuenta ni «Cerrar sesión».
- **Todas las pantallas terminan con el pie de marca** (`pie-marca` en banda: versión, código y firma) **y llevan el selector de tema
  flotante**, abajo a la derecha. Por eso ninguna pantalla usa un `fab` propio y `page-shell` va sin `barraInferior`: el lugar de la
  barra lo deja el pie.

## Colores de las series

Los siete colores del gráfico están en `src/styles/series.css` y **no cambian con el color del tema**. Se probó derivarlos de
la semilla: Material les da a todos la misma luminosidad y, con las siete curvas juntas, varias se confunden.

Cada modo tiene sus valores, comprobados para daltonismo y contraste contra `surface-container-high`. La inflación no es una
alternativa: va en gris y punteada. Para cambiar un color hay que volver a comprobar los seis juntos, en los dos modos y en el
orden del archivo, con un validador de paletas (separación para daltonismo y contraste), y mirar el gráfico.
