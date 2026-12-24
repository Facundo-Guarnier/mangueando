# Auditar o migrar una app

La auditoría **informa, no corrige**: termina en una lista de desviaciones con archivo y línea, y un orden de trabajo.

## 1. Inventario

- **Stack**: versión de React y de Tailwind, y si hay otra librería de componentes.
- **Registro**: ¿hay `registro.lock.json`? Con él, `npm run verificar:registro` y mirar qué está `adaptado` y por qué.
- **Tema**: ¿hay `tema-m3.json`? Correr `tema:check` y `verificar-tema` (`tema.md`). ¿Sigue `fundaciones-m3.css`?
- **Componentes propios** que repiten uno del registro, y cuántas versiones hay de cada uno.
- **Shell**: ¿una sola navegación, o cada pantalla arma la suya?

## 2. Búsquedas

Expresiones para `rg` (o la herramienta de búsqueda del agente), desde la raíz de la app. Ajustar las rutas: se excluyen el tema y lo instalado del registro
(`src/components/ui` y lo que nombre `registro.lock.json`).

```bash
# Colores crudos
rg -n '#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\((?!var)' -P src -g '*.{ts,tsx,css}' -g '!**/styles/**'
# Paleta de Tailwind y alias de shadcn
rg -n '\b(bg|text|border|ring|fill|stroke)-((slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}|white|black)\b' src
rg -n '\b(bg|text|border|ring)-(background|foreground|card|popover|muted|accent|destructive|input|ring)\b|-foreground\b' src
# Tipografía suelta
rg -n 'font-size:|font-weight:|line-height:|\btext-(xs|sm|base|lg|xl|[2-9]xl)\b|\bfont-(medium|semibold|bold)\b' src -g '!**/styles/**'
# Radios, sombras y medidas a mano
rg -nP 'border-radius:|box-shadow:|rounded-\[|\bshadow-(sm|md|lg|xl)\b|-\[\d+px\](?!:)' src -g '!**/styles/**'
# Modo oscuro y hover a mano
rg -n '\bdark:|hover:bg-|prefers-color-scheme' src -g '!**/styles/**'
# Primitivas sin el registro, etiqueta flotante y otras familias de íconos
rg -n '<(button|input|select|textarea|dialog|table)\b|\bflotante\b|window\.(confirm|alert)' src -g '*.tsx'
rg -n "from '(react-icons|@heroicons|@mui|@material-symbols|@radix-ui/react-icons)" src
```

Un resultado es una pista, no una desviación: un color en los datos de un gráfico o un `<button>` dentro de una pieza del
dominio pueden estar bien. Se mira cada uno.

## 3. Revisión visual

Cada pantalla a 390 y a 1280 px, en los modos que tenga la app, contra `anatomia.md` y `patrones.md`:

- ¿Usa el shell y el encabezado comunes, con el ancho que le toca (840 o 1280)?
- ¿Hay un solo botón relleno?
- ¿La misma cosa se ve igual que en las demás pantallas: cards, menús, diálogos, avisos?
- ¿Todos los campos tienen la etiqueta arriba?
- ¿Cada consulta muestra sus cuatro estados?
- ¿Se puede usar con el teclado, con el foco siempre a la vista, también al cerrar una confirmación?
- ¿Todo lo clickeable que dibuja la app reacciona al mouse y al toque (`tema.md`, «Estados de un elemento propio»)?

Guardar las capturas: son la línea base para comparar después de cada cambio.

## 4. Informe

1. **Resumen**: el estado general en tres líneas y cuántas desviaciones hay por regla.
2. **Desviaciones**, agrupadas por regla: `ruta:línea`, qué hay y qué debería haber.
3. **Componentes repetidos**, y qué ítem del registro los reemplaza.
4. **Lo que falta en el registro**, según «Falta un componente» del `SKILL.md`.
5. **Preguntas para el owner**: todo lo que obligue a quitar una función.

Cada paso de la migración es una tarea en GuarNote. Las carga la sesión principal.

## 5. Orden de migración

Cada paso se commitea aparte y se compara con la línea base. Si algo cambia, se sabe qué lo causó.

1. **Línea base**: capturas y tamaño del bundle.
2. **Stack**: React 19 y después Tailwind 4, con los componentes de siempre.
3. **Registro**: los archivos de «Una sola vez por app» del `README.md` de `ui-registro`, y el estilo base (guía
   `registro-de-ui.md`).
4. **Tema**: `tema-m3.json`, el CSS generado y la fuente. En una app que ya tenía Material You, el CSS no cambia.
5. **Primitivas**: las propias quedan como envoltorios finos sobre los ítems, con la misma API, así las pantallas no se tocan
   (guía, «Envoltorios»). Se borra su CSS.
6. **Shell** y pantallas de entrada.
7. **Pantallas**, de la más usada a la menos usada. Los íconos a `lucide-react`, en un commit propio.

Las diferencias visuales que trae el registro son el estándar: no se corrigen en la app para conservar lo anterior.
