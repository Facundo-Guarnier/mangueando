# Contexto del agente

Este archivo es la entrada canónica del agente (Claude Code).
Las reglas que no se deducen del código están acá. Lo largo vive en `docs/`, con enlaces.

## Antes de empezar (cada sesión)

1. Este archivo.
2. `SPEC.md`: estado vivo del proyecto y sus invariantes.
3. `.agents/memory/learnings.md`: aprendizajes de sesiones anteriores de este repo.
4. `docs/diseno.md`: el diseño propio de la app (si el repo es una app).

Bajo demanda, solo cuando la tarea lo necesita:

- `guarnold-hub/base-proyectos/docs/guides/convenciones-de-codigo.md`: al escribir o revisar código y pantallas.
- `guarnold-hub/base-proyectos/docs/guides/registro-de-ui.md`: al instalar, actualizar o tocar un componente de UI, o el tema.
- `docs/guides/`: guías propias de este repo. Las genéricas viven solo en el hub: `guarnold-hub/base-proyectos/docs/guides/` y `guarnold-hub/base-proyectos/docs/principles/`.
- `SETUP.md`: switches de paneles web (Dependabot, protección de ramas, Auth de Supabase). No se automatizan: se le dice al owner, no se intenta.
- `ENTORNO.md`: prerrequisitos de la máquina. Si algo falla con "command not found", correr
  `tools/scripts/verificar-entorno.ps1 -Json` y leer qué falta, sin adivinar.
- `plans/`: planes (ver "Tareas y planes son inmutables"). Las tareas están en GuarNote (sección «Tareas → GuarNote»).

<!-- prettier-ignore-start -->
<!-- flujo-comun:inicio -->
## Flujo de trabajo común

Este bloque es idéntico en todos los repos del owner: se copia literal desde la plantilla del hub y `tools/verificar-agentes.mjs` lo compara. Lo propio de cada proyecto va fuera de él.

### Git

- Los commits van en `dev`, con staging explícito (`git add <archivo>`, nunca `git add -A` ni `git add .`) y solo cuando la tarea está completa y verificada.
- `main` es producción: entra solo por PR desde `dev`, con todos los tests en verde, y el merge lo autoriza el owner para ese PR puntual. Nunca un commit ni un push directo a `main`, ni un merge con algo en rojo, salteado o sin correr. Si una protección traba, se arregla la causa: no se afloja.
- Con la tarea completa y verificada, el agente commitea y pushea a `dev` (o a la rama de trabajo que corresponda) sin esperar que se lo pidan; nunca a `main`.
- El PR se abre solo cuando el owner pide el merge y lo siguiente es mergearlo: no se abre «para ir adelantando».
- Un push a `dev` no corre nada en GitHub Actions: los minutos son limitados y ningún workflow se dispara con un push a una rama que no sea `main`. El CI corre en el PR a `main`, y cada push con el PR abierto lo repite entero. Por eso todo se prueba en la PC antes de abrirlo, y las correcciones se juntan en un solo push.
- Antes de commitear se verifica en qué rama está el checkout, y antes de afirmar que un repo está al día o atrasado se hace `git fetch`.
- Nunca `--no-verify` para esquivar un hook.

### Supabase

- **Producción** se lee por el MCP de solo lectura y un agente nunca escribe en ella: los cambios llegan por el despliegue (CI al mergear a `main`).
- **Desarrollo y tests** corren contra la base local, en el Docker del server, con `supa <cmd>` (mismos argumentos que `supabase`; usarlo no requiere permiso).
- Nunca `supabase start`, `npx supabase <cmd>`, `docker exec` local ni Docker Desktop. En CI sí se usa `supabase`: ahí Docker es el del runner.
- Si el repo todavía no tiene el MCP configurado, no se toca prod y las migraciones quedan como archivo.

### Tareas

- Las tareas viven en GuarNote, por el MCP `guarnote`, con el `project_id` del repo en cada llamada (sección «Tareas → GuarNote»). Las carga la sesión principal; un subagente devuelve los pendientes en su informe.
- Si el MCP falla, se anota en `.borrador-guarnote.md`, se sigue trabajando y se avisa al owner.

### Estilo de trabajo

- Se termina el trabajo sin pedir permiso para lo básico: nada de «¿sigo?».
- Las decisiones reales se le preguntan al owner como opción múltiple en el chat, con la opción recomendada primero.
- Se cuestiona el pedido antes de ejecutarlo cuando hay un problema, una contradicción con lo ya decidido o una alternativa claramente mejor.
- Plan primero para todo cambio no trivial: toca la base, permisos, varios archivos o cambia comportamiento.
- Se reportan salidas reales de lo ejecutado, nunca «debería andar».

### Listo

Una tarea está lista cuando compila, el lint pasa (donde esté configurado) y los tests pasan (donde existan), los tres ejecutados de verdad. Si algo falla, se reporta la salida real.

### Diseño

Cada app tiene su propio diseño, definido en `docs/diseno.md` del repo. No se impone uno común ni se toca la estética sin que el owner lo pida.
<!-- flujo-comun:fin -->
<!-- prettier-ignore-end -->

Detalle de la forma de trabajo, en el hub (repo hermano `guarnold-hub`; si no está en esta máquina, alcanzan las reglas de este archivo): `guarnold-hub/base-proyectos/docs/reglas-de-trabajo.md`, `guarnold-hub/base-proyectos/docs/guides/tareas-en-guarnote.md`, `guarnold-hub/base-proyectos/docs/principles/trabajo-con-varios-agentes.md` y `guarnold-hub/docs/docker-en-el-server.md`.

## Reglas duras

### Agentes de verificación

Los agentes que buscan huecos, contradicciones o errores consumen muchos tokens. Una revisión normal se
lanza sin preguntar. **Preguntar al owner solo antes de un barrido grande o caro** (muchos agentes,
Ultracode, un workflow grande).

### Delegar

Dos vías que no se mezclan: subagentes de la sesión (`Agent`/`Workflow`, con `model` fijado: `sonnet` por
defecto, `haiku` para lo mecánico) o, si la máquina tiene el servidor MCP `orquestador`, el orquestador,
que reparte tareas autocontenidas entre modelos de otros proveedores por nivel y cuota. Cuál usar y cómo
se acepta lo delegado: `guarnold-hub/base-proyectos/docs/principles/trabajo-con-varios-agentes.md` §8.

El prompt de un subagente lleva el título y el `project_id` del proyecto de GuarNote solo si tiene que cargar tareas; si no, el subagente devuelve los pendientes en su informe. Un subagente nunca abre un PR.

### Seguridad

- Ningún secreto en el repo. `.env.example` tiene solo placeholders.
- Sin `service_role` en servidores ni en el cliente. El acceso administrativo va por funciones SQL con el
  rol del administrador y `aal2`.
- RLS en todas las tablas. La UI oculta, pero el control real está en la base.

### Comunicación

- Respuestas breves y precisas: sin preámbulo, sin repetir la pregunta, sin narrar opciones descartadas.
- Las explicaciones de cadenas de dependencias, de permisos y de RLS van completas: ahí la integridad
  pesa más que la brevedad.

## Reglas de código que el modelo no deduce

- **Fechas**: solo las funciones de `src/lib/fechas.ts` (`utils.ts` es del registro de UI: solo `cn()`). Nunca `new Date(string)`. Ver `guarnold-hub/base-proyectos/docs/guides/convenciones-de-codigo.md` §6.
- **Cuatro estados en toda consulta**: `loading` → `error` → `empty` → `data`. `error` va antes que `empty`.
  Un error de carga es estado de la pantalla, no un toast. Usar `esqueleto-lista`, `estado-error` y `estado-vacio` del registro.
- **Tope de ~1000 filas en PostgREST**: al filtrar o contar sobre un conjunto, subir el tope, paginar o
  llevar el filtro a SQL. Paginar siempre con desempate por `id` al final del `order by`.
- **Validar en el borde** (API, RPC, formularios, payloads, URL, `localStorage`) con Zod. Los tipos
  generados no validan nada en runtime.
- **Filtros**: siempre en parámetros de URL y con consulta fresca a la base.
- **UI**: los componentes de `src/components/ui/` se instalan del registro del hub, no se escriben. Cambiar uno se declara en
  `registro.lock.json` o se hace en el registro. Colores solo por rol (`bg-primary`, `text-on-surface-variant`), nunca un hex ni
  los alias de shadcn. Ver `guarnold-hub/base-proyectos/docs/guides/registro-de-ui.md`.
- **Componentes**: cada modal, tabla, card, filtro y formulario en su archivo. Las páginas solo componen.
- **Nombres**: nada de `utils.ts` ni `helpers.ts`. Verbo + sustantivo + contexto para funciones.
- **Antes de borrar algo**, trazar todas sus dependencias (RPC, triggers, vistas, derivaciones). Un `grep` directo no alcanza.
- **Permisos**: doble capa (UI y RLS). Detalle en `guarnold-hub/base-proyectos/docs/guides/convenciones-de-codigo.md` §9.
- **Leer bajo demanda**: buscar primero dónde está algo y leer solo ese archivo.

## Tareas → GuarNote

Proyecto en GuarNote: Mangueando
`project_id`: `81a7c70d-13fc-44be-a7e6-108471026081`

Las tareas, los pendientes y su estado viven en GuarNote y se leen y escriben con su MCP (`mcp__guarnote__*`). No se crean `TODO.md` de pendientes ni archivos en `.agents/tasks/` (los que haya son historial de solo lectura).

Cómo se usa:
1. El `project_id` de arriba se pasa en **cada** llamada (`list_tasks`, `get_task`, `create_task`, `update_task`, `add_task_comment`). El token cubre toda la cuenta: sin `project_id` la llamada falla. Si el id no sirve, `list_projects` y buscar el título exacto.
2. Los estados son `planning`, `todo`, `doing`, `qa`, `done` y `canceled`. `in_progress`, `partial` y `blocked` no son estados: son el prefijo del comentario que se agrega en cada transición.
3. El número lo asigna la base. `#2026-0123` es `task_number: 123`.

Quién carga: la sesión principal. Un subagente no carga tareas por su cuenta: devuelve los pendientes en su informe. Solo lo hace si el pedido se lo indica y trae el `project_id`.

Si el MCP no responde: anotar en `.borrador-guarnote.md` (excluido en `.git/info/exclude`), seguir trabajando y avisar al owner. Cuando vuelve, se cargan las tareas y se borra el archivo.

Al cerrar un trabajo, los pendientes importantes se cargan con `create_task` sin preguntar y se avisan los números.

Formato, estados y flujo completos: `guarnold-hub/base-proyectos/docs/guides/tareas-en-guarnote.md` (solo en el hub, no se copia al repo).

## Tareas y planes son inmutables

Como las migraciones, un plan o una tarea cerrada no se reescribe.

- Una tarea o plan cerrado solo admite **agregados**: aclaraciones, justificaciones y referencias a
  tareas futuras.
- Un cambio de alcance o una corrección es una tarea o plan **nuevo**, con ID nuevo, que referencia y
  reemplaza al anterior.
- El estado de un plan se cambia agregando una línea a `## Bitácora de estado` al final del archivo. El
  estado vivo es la última línea.
- En una tarea abierta, el estado (`status` real: `planning`, `todo`, `doing`, `qa`, `done`, `canceled`; con prefijo de comentario `in_progress`, `partial` o `blocked` en cada transición) es un registro
  agregado: un comentario nuevo en GuarNote por transición, nunca uno editado. Un `done` con alcance
  incompleto documenta qué falta y por qué.
- Una tarea cerrada (`done` o `canceled`) no se edita: solo se le agregan comentarios y referencias.

## Skills

Las skills viven solo en `.claude/skills/` (no hay espejo en `.agents/skills/`). La plantilla (`guarnold-hub/base-proyectos/`)
es la fuente de verdad: un repo puede estar atrasado, nunca adelantado. Cada repo declara su perfil en
`guarnold-hub/tools/proyectos-guarnote.json` y las recibe con `node tools/sincronizar-skills.mjs --repo <ruta>`
(`no-app`: solo las de flujo; `app`: más testing, doc-generator y multilayer-flow-verification; `app-supabase`: además
`supabase` y `db-new-migrations`; `material-you` solo si `docs/diseno.md` dice «Material You: sí»).

- `cavekit-plan`: discovery → `plans/NOMBRE-AAAA-MM.md` (QUÉ y PORQUÉ).
- `cavekit-spec`: único mutador de `SPEC.md` y del contenido de las tareas en GuarNote (CÓMO). Con `bug:` registra el error y su invariante.
- `cavekit-build`: implementa la tarea activa (planifica, ejecuta, valida; ante un fallo, registra el bug con `cavekit-spec`).
- `testing`: tests Vitest desde los criterios de aceptación y la §V de la tarea. Sin tests triviales.
- `multilayer-flow-verification`: auditoría de flujos en tres capas (UI, permisos, backend) antes de liberar un módulo.
- `pr-fix`: revisar y arreglar checks de PR fallidos.
- `precommit-fix`: resolver fallos de pre-commit ejecutando el hook de verdad.
- `doc-generator`: explorar un módulo y generar su documentación en `docs/`.
- `material-you`: tema Material 3 desde una semilla y composición de pantallas con los componentes del registro de UI. Se aplica **solo** si `docs/diseno.md` dice «Material You: sí»; en cualquier otro caso manda el diseño propio del repo.

## Flujo para una funcionalidad nueva

1. `cavekit-plan` → `plans/NOMBRE-AAAA-MM.md`. Si el cambio es chico y acotado, se puede saltear.
2. `cavekit-spec` → tarea en GuarNote (`create_task`; el ID `#AAAA-XXXX` lo asigna la base). Actualizar §G, §V e §I de `SPEC.md` si corresponde.
3. `cavekit-build` → implementar la tarea.
4. Tests: unitarios con `testing`; integración de RLS y permisos contra el Supabase local
   (`supa start`) (`guarnold-hub/base-proyectos/docs/guides/testing-strategy.md`); la app real con el harness de exploración
   (`guarnold-hub/base-proyectos/docs/guides/browser-exploration-harness.md`).
5. Bug encontrado en cualquier paso: `cavekit-spec` con `bug:`. Se corrige el código **y** la especificación.
6. `doc-generator` sobre el módulo tocado, para mantener `docs/` al día.

## Comandos

```bash
npm run dev           # servidor de desarrollo (puerto en puerto-dev.ts; override con VITE_DEV_PORT en .env)
npm run build         # build de producción
npm run lint          # ESLint
npm test              # Vitest: unitarios e integración (la integración necesita el Supabase local: `supa start`)
npm run test:e2e      # Playwright, si está configurado
```

- El puerto de dev es **uno solo**, en `puerto-dev.ts`, versionado. El `.env` es ignorado por git: un clon
  nuevo caería al puerto por defecto de Vite y chocaría con otro proyecto.
- La clave es `VITE_DEV_PORT`, leída con `loadEnv` de Vite. Playwright no lee `.env` por sí solo.
- Los tests de integración corren contra el Supabase local (`supa start`), nunca contra prod. Ver `guarnold-hub/base-proyectos/docs/guides/testing-strategy.md`.

## Memoria

- **Inicio**: leer `.agents/memory/learnings.md`.
- **Cierre**: guardar por cuenta propia lo que cumple la regla (cierto solo en este repo; no datos de la máquina
  ni parches de configuración, que van en la configuración) como una línea `- [AAAA-MM-DD] contexto: aprendizaje`, y
  avisar en una línea qué se guardó. No se pregunta.
- **Memoria general del dueño** (reglas que valen para todos sus proyectos): vive en el hub, no en este repo. Se
  busca en este orden: `$env:GUARNOLD_HUB` si está seteada; un `guarnold-hub/` hermano de este repo subiendo
  por el árbol de carpetas; `D:\Repositorios_GitHub\guarnold-hub\`; `C:\Repositorios_GitHub\guarnold-hub\`.
  Si no está, se sigue sin ella: el repo es autosuficiente. No se copia su contenido acá.
  La entrada es `.claude/memory/MEMORY.md`, un índice: se abre solo el archivo del tema que la tarea necesita.
- Lo útil solo en este repo va acá. Lo útil en cualquier proyecto va al hub.
- Qué no va a `learnings.md`: datos de la máquina o de una herramienta (alias, variables de entorno, PATH, un puerto ocupado por otra sesión) ni parches para un script roto que viene de la plantilla. Eso vale para todos los repos: se arregla en la herramienta, o se anota como comentario en la tarea de GuarNote que lo arregla. Acá va solo lo que es cierto de este repo.

## Idioma

Todo lo propio del repo se escribe en español: documentación, comentarios, mensajes de commit y reportes.
Los identificadores de código siguen el idioma que ya tenga el código existente.

## Reglas que deben seguir el dominio y la UI

La app compara alternativas de inversión y decide «cuota o efectivo» en Argentina. Conceptos y supuestos en `docs/dominio.md`,
fórmulas en `docs/calculos.md`, alcance y decisiones en `plans/PRIMERA-VERSION-2026-12.md`. Es de un solo usuario por
dispositivo: no hay roles, permisos, cuenta ni backend.

- **Los cálculos van en `src/motor/`, sin DOM, sin React y sin red.** Un componente lee campos, llama al motor y muestra. Nunca
  una fórmula en un componente ni en un hook.
- **Toda fórmula lleva su prueba**, con el valor esperado calculado por una fórmula escrita en la prueba, nunca copiado de la
  salida del programa.
- **Los valores de referencia de `docs/calculos.md` no cambian.** Si un cambio altera un resultado que ya existía, se le dice al
  owner antes de hacerlo, con un ejemplo de antes y después.
- **Las curvas del simulador no se usan para descontar cuotas**: incluyen aportes e interés que todavía no se puede cobrar.
- **Las tasas se comparan por tasa efectiva de 30 días**, no por TNA.
- **`referencia/` es de solo lectura** y no se importa desde `src/`; las pruebas sí la usan para comparar.
- **Todo dato externo es opcional**: editable, con su fecha a la vista, validado con Zod y con la app funcionando sin red. Un
  valor escrito por el usuario nunca se pisa.
- **El veredicto dice por cuánto y contra qué.** Nada de «te conviene» a secas ni de lenguaje de asesoramiento financiero.
