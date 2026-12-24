# Versionado automático

Sistema de versionado por CI (GitHub Actions). **Cada PR a `main` genera una versión**; cada merge a `main` genera un **git tag**. La versión vive en `package.json` y la app la muestra en el **sidebar** y (si se puede) en el **login**.

> Destilado de un proyecto real y **generalizado**: los `package.json`/`metadata.json` son plantillas con `[FILL PER PROJECT]` — **no** se copian tal cual, se adaptan por proyecto.

---

## 1. Piezas

| Archivo | Ubicación en el repo del proyecto | Rol |
|---|---|---|
| `.github/workflows/update-metadata.yml` | `.github/workflows/` | En el PR a `main`: escanea secretos (gitleaks) y, si la rama tiene la misma versión que `main`, escribe `version` + `gitURL` en `package.json` y commitea en la rama. Un push a `dev` no corre nada (sin `[skip ci]`, ver abajo). |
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
                          └─ commit "chore: update metadata ..." + push a la rama
                                   │
                          merge a main (solo por PR desde dev,
                          que autoriza el owner)
                                   │
main (merge del PR) ─────────►  create-tag-on-merge.yml
                          └─ git tag 2026.07.16-b31
```

El commit automático NO lleva `[skip ci]`: con un squash a `main` la marca queda en el cuerpo del commit, y GitHub y
Netlify saltean todo lo de `main`, también el despliegue de la base. La versión sube una vez por pase: el paso «¿Sube la
versión?» compara la rama con `main`, y un push con el PR abierto no la vuelve a subir.

⚠️ Ese commit queda como cabeza del PR y GitHub le marca los checks en rojo con 0 segundos, porque un push con el
`GITHUB_TOKEN` no dispara workflows. No es una falla y **no se re-ejecuta** (cancela la corrida buena y la paga de nuevo):
vale la corrida del commit anterior.

🔴 **No se mergea antes de que «Secretos y versión» termine en verde** (menos de un minuto). Antes, comprobar que la
versión de `package.json` en el PR sea distinta de la de `main`. Si se mergea antes, `main` queda con código nuevo y la
versión vieja: no hay tag ni APK nuevos y la PWA no avisa que hay actualización. «Create Tag on Main» queda en rojo para
que se note, y se corrige en el siguiente PR de `dev` a `main`.

Si a `main` entró un PR desde otra rama, `main` queda con una versión que `dev` no tiene. El job lo detecta y falla:
se integra con `git merge origin/main` en `dev`.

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
