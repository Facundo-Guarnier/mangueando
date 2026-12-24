# docs/

Documentación **propia** del proyecto. La documentación genérica (guías, principios, diseño de Claude Design)
vive solo en el hub y no se copia: se cita por ruta.

| Dónde | Qué guarda | Cuándo se lee |
|---|---|---|
| [`guides/`](guides/) | Guías **de este proyecto**: su dominio, sus decisiones, sus datos. Índice adentro | Al trabajar en lo que cubren |
| [`dominio.md`](dominio.md) | Qué modela la app, los supuestos y el origen de los datos | Antes de tocar cálculos, textos o datos externos |
| [`calculos.md`](calculos.md) | Las fórmulas y los casos de prueba | Al escribir o revisar el motor |
| [`diseno.md`](diseno.md) | El diseño de esta app | Al tocar pantallas o componentes |
| `guarnold-hub/base-proyectos/docs/guides/` | Recetas genéricas: cómo implementar algo (auth, testing, observabilidad) | Cuando vas a construir eso |
| `guarnold-hub/base-proyectos/docs/principles/` | Criterios de decisión: cómo se decide, no cómo se implementa | Al definir el enfoque de algo |
| `guarnold-hub/base-proyectos/docs/claude-design/` | Convenciones de diseño y generación de UI | Al crear pantallas o componentes |

Si el hub no está en esta máquina, alcanzan las reglas de `AGENTS.md`.

## Y dónde NO va la documentación

| Va en | ⊥ acá |
|---|---|
| Reglas de trabajo del repo | `AGENTS.md` (raíz) |
| Qué hace el proyecto y su estado | `SPEC.md` (raíz) |
| Switches en paneles web | `SETUP.md` (raíz) |
| Aprendizajes de este repo | `.agents/memory/` |
| Contexto de dominio (el PORQUÉ) | `AGENTS.md` › «Reglas que deben seguir el dominio y la UI» y [`dominio.md`](dominio.md) |

**Regla:** una guía propia nueva se agrega al índice de `guarnold-hub/base-proyectos/docs/guides/README.md`, o no existe: nadie la
encuentra si no está listada. Una guía que sirve en cualquier proyecto no va acá: se propone al hub.
