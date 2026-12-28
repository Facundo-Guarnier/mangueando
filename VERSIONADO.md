# Versionado automático

Sistema de versionado por CI (GitHub Actions). **Cada PR a `main` genera una versión**; cada merge a `main` genera un **git tag**. La versión vive en `package.json` y la app la muestra en el **sidebar** y (si se puede) en el **login**.

> Destilado de un proyecto real y **generalizado**: los `package.json`/`metadata.json` son plantillas con `[FILL PER PROJECT]` — **no** se copian tal cual, se adaptan por proyecto.

---

## 1. Piezas

| Archivo | Ubicación en el repo del proyecto | Rol |
|---|---|---|
| `.github/workflows/update-metadata.yml` | `.github/workflows/` | Todo lo que corre en el PR a `main`: escanea secretos (gitleaks), integra `main` en la rama y, si la rama tiene la misma versión que `main`, escribe `version` + `gitURL` en `package.json` y commitea en la rama. Después corre los tests (`ci.yml`) y CodeQL (`codeql.yml`) y publica «Listo para main». Un push a `dev` no corre nada (sin `[skip ci]`, ver abajo). |
| `.github/workflows/create-tag-on-merge.yml` | `.github/workflows/` | En `main`, al mergear el PR: crea el git tag con la versión de `package.json`. Si ese tag ya existe en otro commit, falla (ver §3). |
| `package.json` | **raíz del repo** | Fuente de verdad de la versión. La app lee `version` de acá. |

> ⚠️ En el stash original los 4 archivos estaban juntos en `.github/workflows/`. Solo los `.yml` van ahí. `package.json` y `metadata.json` van en la **raíz** del repo.

---

## 2. Formato de versión

```
AAAA.MM.DD-b<run_number>      ej: 2026.07.16-b31
```

- `AAAA.MM.DD` → fecha del build (UTC del runner).
- `b<run_number>` → número de build incremental de GitHub Actions (`github.run_number`).

No es semver. Es una versión-fecha legible que identifica de forma única cada build y permite trazar "qué está corriendo en producción".

---

## 3. Flujo completo

```
`dev` ──PR a `main`──►  update-metadata.yml
                          ├─ version = 2026.07.16-b31
                          ├─ gitURL  = URL del repo
                          ├─ commit "chore: update metadata ..." + push a la rama
                          ├─ tests + CodeQL
                          └─ estado «Listo para main» (exigido por GitHub)
                                   │
                          merge a main (solo por PR desde dev,
                          que autoriza el owner)
                                   │
main (merge del PR) ─────────►  create-tag-on-merge.yml
                          └─ git tag 2026.07.16-b31
```

El commit automático NO lleva `[skip ci]`: con un squash a `main` la marca queda en el cuerpo del commit, y GitHub y
Netlify saltean todo lo de `main`, también el despliegue de la base. La versión sube una vez por pase: el paso «Integrar main y subir la
versión» compara la rama con `main`, y un push con el PR abierto no la vuelve a subir.

🔴 **Solo se mergea con «Listo para main» en verde**, y GitHub lo exige: es el único check requerido de `main`. Sale en
verde si secretos, versión, tests y CodeQL terminaron bien sobre el commit que se va a mergear, que es el de
versión. Un job en rojo, cancelado o salteado lo deja en rojo, y un PR de solo documentación también corre los tests.

GitHub exige además que la rama tenga lo último de `main`. El bot lo integra al empezar, así que lo que se prueba es
exactamente lo que se mergea. Si `main` avanzó con el PR ya en verde, «Update branch» lo integra y vuelve a probar.

⚠️ CodeQL frena el merge si el PR trae una alerta **nueva** de seguridad `high` o `critical` en los archivos que cambia; las
viejas y las menores solo informan. Una falsa se descarta en *Security → Code scanning*, con motivo, y se re-ejecutan los
jobs fallidos.

⚠️ Por el push del bot GitHub crea además una corrida sin jobs, que pide aprobación y termina en rojo. No es una falla
y no hay que aprobarla ni re-ejecutarla: vale «Listo para main».

Para reintentar se re-ejecuta la corrida del **último** push: una vieja falla a propósito. Un PR abierto contra otra rama
y pasado después a `main` no dispara nada: se cierra y se reabre.

Un PR de Dependabot nunca recibe ese estado y queda bloqueado a propósito: sus cambios se integran por `dev`.

Si `main` no se integra sola (conflicto), el job falla: se hace `git merge origin/main` en `dev`, se resuelve y se pushea.

> El flujo estándar es `main` + `dev`, sin feature branches (ver `AGENTS.md` › «Git y "listo"»). El workflow
> `update-metadata.yml` corre en el PR a `main`, desde la rama que sea: un push suelto no gasta minutos.

---

## 4. Qué debe hacer la app (UI)

**Requisito:** mostrar la versión leída de `package.json` en:

1. **Sidebar** — siempre visible (footer del sidebar, texto chico/atenuado). Obligatorio.
2. **Login** — si es posible (pie de la pantalla de login). Deseable.

`package.json.version` es la **única fuente de verdad** de la versión. Si el proyecto tiene error tracking (`__APP_VERSION__` en reportes de error), debe leer de acá también — **no** usar el git short SHA como versión paralela: un solo número para UI y telemetría.

Cómo leer la versión en Vite/React:

```ts
// vite.config.ts — inyectar la versión en build time
import pkg from "./package.json";
export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
});
```

El mismo `define` va también en `vitest.config.ts`, al nivel de `test`. Es otra configuración: sin él, el primer test que monta un componente con la versión falla con `ReferenceError: __APP_VERSION__ is not defined`.

```ts
// src/vite-env.d.ts
declare const __APP_VERSION__: string;
```

```tsx
// componente de versión, reusable en sidebar y login
export function AppVersion() {
  return <span className="text-m3-label-sm text-on-surface-variant">v{__APP_VERSION__}</span>;
}
```

> Alternativa sin tocar `vite.config`: `import pkg from "../package.json"` con `resolveJsonModule` activo. Preferir `define` para no meter todo el `package.json` en el bundle.

### Si el proyecto YA tenía versión por git SHA (migración)

Caso real (una app con TanStack Start): `vite.config.ts` resolvía `__APP_VERSION__` con `git rev-parse --short HEAD` para el error tracking. Para migrar al esquema fecha-build:

1. Cambiar `resolveAppVersion()` para que lea `pkg.version` de `package.json` (manteniendo el override `VITE_APP_VERSION` y el fallback `"dev"`) en vez de ejecutar git.
2. **No** crear un símbolo nuevo: reutilizar el `__APP_VERSION__` existente → el error tracking pasa a reportar la versión fecha-build sin tocar `errorLogger`/`GlobalErrorBoundary`.
3. Actualizar el comentario de `vite-env.d.ts` (decía "git short SHA").
4. Agregar el componente `AppVersion` en sidebar/login.

---

## 5. Cómo aplicarlo a un proyecto nuevo

1. Copiá los `.yml` a `.github/workflows/` del repo del proyecto.
2. Copiá `package.json`/`metadata.json` **solo si el repo no los tiene**. Si ya existen (Lovable los genera), **NO los pises**: agregá/ajustá a mano los campos `screenName`, `gitURL` y dejá que el workflow maneje `version`.
3. Completá los `[FILL PER PROJECT]`.
4. Verificá permisos del workflow: Settings → Actions → *Workflow permissions* → **Read and write**. Sin esto, no puede pushear ni taggear.
5. Agregá el componente `AppVersion` al sidebar (y login si aplica) — ver §4.
6. Primer PR `dev` → `main` (cuando el owner lo pida) → confirmá que se auto-commiteó la versión y, al mergear, que apareció el tag.
