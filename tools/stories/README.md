# tools/stories — el workbench, y el flow-board

Lo que hace que un catálogo de componentes **muestre lo que el usuario vería**, y lo que le falta
para mostrar un **flujo** en vez de una pantalla suelta.

## Qué reparte

| Archivo | Va a | Tipo |
|---|---|---|
| `ladle-config.mjs` | `.ladle/config.mjs` | `molde` — el puerto es del repo |
| `ladle-components.tsx` | `.ladle/components.tsx` | `molde` — los proveedores son del repo |
| `EstadosDeConsulta.stories.tsx` | `src/stories/` | `molde` — los 4 estados de toda consulta; los textos son del producto |
| `_flow/DeviceFrame.tsx` | `src/stories/_flow/` | `copia` |
| `_flow/FlowBoard.tsx` | `src/stories/_flow/` | `copia` |
| `_mocks/cuatroEstadosDeConsulta.tsx` | `src/stories/_mocks/` | `copia` — para páginas con react-query |
| `verificar-stories.mjs` | `tools/scripts/` | `copia` — pide `@playwright/test` |
| `capturar-stories.mjs` | `tools/scripts/` | `copia` — captura y compara byte a byte |

Pide `@ladle/react` como devDependency, y estos ítems del registro de UI (`SETUP.md` §9; 🔗
`guarnold-hub/base-proyectos/docs/guides/registro-de-ui.md`): `button`, `estado-error`, `estado-vacio` y `esqueleto-lista`.
Sin ellos las stories ⊥ compilan. `_mocks/` pide además `react-router-dom` y `@tanstack/react-query`.

⚠️ Este catálogo es el de **tu app**: pantallas, flujos y componentes de dominio. Los componentes del registro ya tienen el
suyo (`guarnold-hub/ui-registro`, `npm run dev`) ∴ ⊥ se les escriben stories acá.

## 🔴 Lo primero: sin `.ladle/components.tsx` el catálogo entero miente

Medido en el piloto (2026-09-20): **14 stories, las 14 rotas.** Sin Tailwind (todo apilado, sin
colores) y sin i18n (literales `login.titulo` en pantalla).

⊥ era el bug de una story: **el archivo ⊥ existía**. Ladle monta cada story sola ∴ lo que la app
carga en `main.tsx` acá ⊥ existe salvo que se declare.

⚠️ **Y ⊥ falla nada**: el server levanta, las stories renderizan, cero errores en consola. Un
catálogo sin estilos **se ve como un catálogo** hasta que alguien mira. 🔗
`guarnold-hub/base-proyectos/docs/principles/chequeos-que-mienten.md`.

**Verificalo con un dato**, ⊥ leyendo el config — pegá esto en la consola del navegador con una
story abierta:

```js
const d = document.createElement('div')
d.className = 'flex gap-6'
document.body.appendChild(d)
getComputedStyle(d).display   // 'block' = ⊥ compila · 'flex' = OK
```

En el piloto: `block` / `gap: normal` antes, `flex` / `gap: 24px` después.

⚠️ **`components.tsx` ⊥ tiene HMR.** Crearlo con el server corriendo ⊥ hace nada: **reiniciá**.

## El flow-board: varias pantallas en fila

Un catálogo muestra **una** pantalla aislada, y para un componente está bien. Pero un flujo es **la
relación entre pantallas**: qué viene después, qué se pierde al volver, si el paso 3 repite algo
que el 1 ya pidió. Eso ⊥ se ve mirando de a una, por más que estén todas.

`FlowBoard` + `DeviceFrame` las ponen en fila, a escala, con las transiciones **etiquetadas**.

```tsx
<FlowBoard titulo="Entrar y llegar a las notas" descripcion="…">
  <DeviceFrame titulo="1 · Login"><LoginPage /></DeviceFrame>
  <Transicion>Entra con passkey</Transicion>
  <DeviceFrame titulo="2 · Cargando"><EsqueletoLista forma="grilla" /></DeviceFrame>
</FlowBoard>
```

### 🔴 Adentro de los frames van los componentes REALES

⊥ una copia «para el board». Si el board renderiza una copia, es un Figma adentro del repo: se
desactualiza solo y nadie se entera. Renderizando el componente que se despacha, **⊥ puede
mentir** — y ⊥ queda nada que «mover a producción» después.

∴ lo único mock son **los datos**, ⊥ la UI. 🔗 `guarnold-hub/base-proyectos/docs/principles/herramientas-en-silo.md`, que es de
donde sale esta regla: un `src/prototypes/` que después se mueve a `src/features/` es el mismo
trasplante, adentro del repo.

### La etiqueta de la transición ⊥ es decoración

«El usuario toca Entrar» es una transición; «→» a secas ⊥ dice nada. Cuando una flecha ⊥ se puede
etiquetar, casi siempre es porque **el paso ⊥ está decidido todavía** — y eso es el hallazgo.

## Lo que el board encuentra y el código ⊥

Hallazgos reales del piloto, la primera vez que se miró:

- El login **centrado verticalmente en 780 px** deja un vacío grande arriba en móvil. Maximizado ⊥
  se ve.
- El esqueleto de carga usaba la grilla de **5 columnas** donde a 390 px la real tiene **2** ∴ ⊥ se
  parecía a lo que llega — justo el salto de layout que venía a evitar.
- Un estado vacío que dice *«usá el botón +»* cuando **ese botón ⊥ entra en el frame**.

Ninguno sale de leer el JSX: el markup es correcto en los tres.

## Stories de PÁGINA: las 4 variantes, sin red

Una story de componente muestra una pieza. Una de **página** muestra lo que ve el usuario — y es
la única forma barata de ver una pantalla **cargando, fallando y vacía**, que en la app real son
estados que duran 200 ms o que hay que provocar.

🔴 Y son la prueba de que la página maneja los 4 estados: si la variante «Con error» muestra el
vacío, **el bug es de la página**. Así aparecieron, en el piloto, 4 páginas que decían «vacío»
mientras cargaban o cuando la carga fallaba — una de ellas la papelera, justo la pantalla donde
alguien viene a recuperar algo.

Dos patrones según de dónde saca los datos la página:

| La página lee de… | Receta |
|---|---|
| **react-query** (`useQuery`) | `_mocks/cuatroEstadosDeConsulta.tsx` (esta carpeta). Cliente con `enabled: false` por defecto ∴ **ninguna consulta toca la red**; el estado se siembra en la cache. Medido: 0 pedidos fuera de localhost en las 4 variantes |
| **un contexto global** | Proveé el contexto **REAL** (el mismo objeto que importa la app) con valores falsos, y un Proxy que devuelva una función vacía para lo que ⊥ pases. ⚠️ ⊥ un `createContext` nuevo: ver abajo |

### Cuatro trampas, todas medidas

1. **Un `export const { A, B } = …` desestructurado tira abajo el servidor ENTERO.** Ladle
   descubre stories leyendo los exports estáticamente; con uno desestructurado revienta
   (`namedExportToStory` → `Cannot read properties of undefined`) y ⊥ carga ninguna. Exports
   explícitos, uno por línea.
2. **Ladle toma CUALQUIER export como story.** Un `export const MockContext = createContext()`
   aparece en el sidebar como una story más, rota (`render2 is not a function`). Lo auxiliar ⊥ se
   exporta desde un `.stories.tsx`.
3. **Mockear un contexto con `createContext` propio ⊥ mockea nada.** El componente lee el
   contexto de la app —otro objeto— ∴ el mock ⊥ llega y el componente revienta con *«must be used
   within Provider»*. En el piloto: **las 6 stories de un componente, rotas, y nadie lo sabía**.
4. **`new QueryClient()` en el cuerpo del componente** se recrea en cada render y la cache
   sembrada se pierde. Va en `useState(() => …)`.

## `verificar-stories.mjs` — que ninguna story reviente

Abre cada story en un navegador real y falla si alguna tira. Existe porque en el piloto **7 de 76
stories estaban rotas** y ⊥ había nada que las abriera: aparecían en el sidebar con su nombre, como
las demás. Typecheck, tests y Ladle, todos verdes.

⚠️ Su primer mutante —una story que tira— **dio verde**: la story se agregó con el server
corriendo, la app todavía ⊥ la tenía, y «Story not found» ⊥ es un `pageerror`. Ahora cuenta como
rota. Los dos mutantes (tira / agregada en caliente) en rojo.

⊥ va en el pre-commit: necesita Ladle levantado. `npm run verificar:stories` con `LADLE_URL`.

⚠️ **Todas rotas con «WebSocket closed without opened.»** ⊥ son las stories: es el puerto de recarga.
Cada Ladle busca uno libre desde el 24678; dos que arrancan a la vez encuentran libre el mismo, y el
que lo pierde lo dice una sola vez en su terminal (`WebSocket server error: Port 24678 is already in
use`) y sigue. Medido con dos apps: 4 de 4 rotas en una, 0 en la otra; con un `hmrPort` propio en cada
`.ladle/config.mjs`, 0 en las dos. En una app sin `hmrPort`, alcanza con reiniciar ese Ladle.

## `capturar-stories.mjs` — refactors «que ⊥ cambian nada visible»

Captura cada story en PNG y compara contra una captura anterior, **byte a byte**. Mismo
navegador, mismo viewport, animaciones apagadas ⟶ si el CSS resultante es idéntico, el PNG también.

```bash
node tools/scripts/capturar-stories.mjs base          # antes del cambio
node tools/scripts/capturar-stories.mjs despues base  # después: lista las que cambiaron
```

Probado en el segundo repo migrando un sistema de color de 224 usos a tokens. Control: dos
capturas sin cambios, idénticas. Mutante: bajar 1% la luminosidad de un token, detectado. Y
atrapó **4 bugs que ⊥ vieron typecheck ni tests** — entre ellos, que las primitivas de color se
habían escrito a ojo y el violeta de la marca había cambiado sin que nadie lo notara.

⚠️ Byte-idéntico es estricto a propósito. Cuando da diferencias, **medí cuánto** antes de
aceptar: 1/255 en un canal es redondeo; 40/255 es un bug.

⚠️ Solo ve lo que hay en stories. Un cambio en algo que ⊥ tiene story (el `index.html`, una
página sin story) pasa sin comparar — esta herramienta es tan buena como la cobertura del
catálogo.

## Al instalar

1. Instalar los ítems del registro (`SETUP.md` §9) y `npm install -D @ladle/react@5.1.1`.
2. Copiar los archivos de la tabla a sus rutas; `_mocks/`, solo si la app usa react-query. **Ajustar los dos puertos** en
   `config.mjs` (🔗 `guarnold-hub/PUERTOS.md`) y sumar a `components.tsx` los proveedores que monte `src/main.tsx`.
   `npm run ladle:build` prueba que todo compila, sin levantar un server.
3. Levantar, abrir una story y **correr el chequeo de Tailwind de arriba**. Es el paso que ⊥ se
   saltea: sin él ⊥ sabés si el catálogo dice la verdad.
4. El primer board: el flujo de entrada (login → carga → vacío). Es el que todo producto tiene.
5. Con Ladle corriendo: `npm run verificar:stories`. Si da 0 stories, **falla** — ⊥ es verde.
