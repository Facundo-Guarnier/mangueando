# Setup manual — lo que ⊥ se puede automatizar

Pasos que **⊥ viven en el repo**: son switches en paneles web (GitHub, Supabase, Netlify). Ningún
script ni agente puede activarlos — **los hace una persona, una vez, por proyecto**.

Existen acá porque son invisibles: nada en el código delata que faltan, y su ausencia ⊥ rompe el
build. Simplemente ⊥ estás protegido.

> Al crear un repo nuevo desde esta plantilla, recorrer esta lista. Las secciones 1 a 7 son paneles; la 8 y la 9 son
> comandos en el repo. En una app conviene empezar por ellas: hasta terminar la 9 no compila. La 10 espera a que el sitio se
> publique: dejarla como tarea en GuarNote al crear el repo.

---

## 1. GitHub — Dependabot

`https://github.com/<owner>/<repo>/settings/security_analysis`

> 💡 **Conviene hacerlo a nivel de cuenta**, ⊥ repo por repo:
> `https://github.com/settings/security_analysis`
>
> Ahí cada opción tiene **dos controles distintos**, y hacen cosas distintas:
> - **`Enable all`** → afecta a los repos que **ya existen**.
> - ☑️ **"Automatically enable for new repositories"** → **el que realmente importa**: cubre todo
>   lo que se cree después. Sin tildarlo, en un mes estás igual que antes.
>
> A nivel de cuenta activar también:
> - **Push protection for yourself** — bloquea commits con secretos en repos públicos.
> - **Private vulnerability reporting** — permite que alguien reporte una vulnerabilidad **en
>   privado** en vez de abrir un issue público. Gratis, y evita que un problema se haga público
>   antes de que puedas arreglarlo.

| Opción | Acción | Por qué |
|---|---|---|
| **Dependency graph** | ✅ Enable | Requisito de todo lo demás. Solo lectura |
| **Dependabot alerts** | ✅ Enable | Avisa de vulnerabilidades. Sin esto ⊥ funciona nada |
| **Dependabot security updates** | ✅ Enable | PRs **solo para arreglar vulnerabilidades**, ⊥ para actualizar por actualizar |
| **Dependabot version updates** | ✅ Enable, **acotado** | Lo gobierna `.github/dependabot.yml` (copia de `tools/dependabot.yml`): una vez al mes, un PR agrupado por ecosistema, 7 días de cooldown y sin saltos mayores. Sin ese archivo GitHub usa sus defaults y llueven PRs que se terminan ignorando — y un Dependabot ignorado tapa las alertas que sí importan |
| **Grouped security updates** | ❌ por ahora ⊥ | Junta varios arreglos en un PR: si rompe, ⊥ se sabe cuál fue. Con pocas alertas al año, uno por PR se revisa mejor. Activarlo si algún día llueven |
| **Dependabot on self-hosted runners** | ❌ ⊥ aplica | Se usan los runners de GitHub |

**Secret scanning** y **Push protection**: ✅ si aparecen (gratis en repos públicos). Detectan
credenciales **antes** de que se suban. Complementan a `gitleaks` del pre-commit, ⊥ lo reemplazan.

## 2. GitHub — protección de rama `main`

**`main` es la rama de producción**: el host (Netlify) despliega `main` ∴ lo que llega ahí sale
publicado. `dev` es donde se trabaja. 🔗 convención completa en `METODOLOGIA.md` del hub.

`Settings → Branches → Add rule`

- ✅ **Require status checks to pass** → marcar el check de **Netlify** y el de **tests**.
  Un deploy roto **bloquea el merge** en vez de avisar después. Vale más que cualquier notificación.
- ✅ Require a pull request before merging.

### Y `dev`: solo lo irreversible

`dev` es donde se trabaja a diario ∴ **⊥ se le exige PR** (el flujo es: el agente commitea y pushea
cuando la tarea está completa y verificada). Se prohíbe solo **reescribir el historial** (force push) y **borrar la rama**
(es la default), con `enforce_admins` para que también le valga al dueño.

Las dos protecciones —`main` y `dev`— las pone `node tools/verificar-protecciones.mjs --arreglar`
(hub), ⊥ el panel. Mismo criterio: solo en repos con `main` **y** `dev`.

### 🔴 Antes de marcar esto como hecho: ¿se mergea algo a `main`?

Proteger `main` **⊥ sirve de nada si nada entra a `main`**. Si el trabajo se acumula en `dev` y el
merge no ocurre, esta regla está cuidando el pasado: lo que se escribe todos los días ⊥ pasa por
ningún check, y lo publicado envejece sin que nadie lo note.

Dos cosas que ! verificarse **por medición, ⊥ por lectura del panel**:

```bash
git log -1 --format=%ad main          # ¿de cuándo es lo publicado?
git log --oneline main..dev | wc -l   # ¿cuánto hay sin publicar?
```

Si esa segunda cuenta crece sin techo, el problema ⊥ es la protección de `main`: es que el flujo
`dev` → PR → `main` ⊥ está ocurriendo. Arreglar eso primero.

⚠️ Y revisar que el CI esté repartido según `guarnold-hub/base-proyectos/docs/guides/ci-minutos.md` (guía del hub): todo corre en
`pull_request` a `main` y un push a `dev` no corre nada. No se agrega `push` de ninguna rama que no sea `main`.

## 3. Supabase — Auth

`Dashboard → Authentication`

- ✅ **Confirm email** (Providers → Email). Sin esto, cualquiera se registra con el mail de otro y
  la cuenta queda irrecuperable para su dueño real.
- ✅ **Leaked password protection** (Passwords). Compara contra HaveIBeenPwned. **Viene apagado.**
- ✅ **URL Configuration** → las URLs de redirect permitidas. Sin esto, el reset de contraseña y el
  callback de OAuth fallan en producción.

## 4. Supabase — Advisors

`Dashboard → Advisors → Security` — es **splinter**, el linter de la base.

⚠️ **⊥ es un paso de "activar": hay que correrlo y leerlo.** Detecta lo que ningún análisis de
código puede ver, porque lee **la base**, ⊥ el código:
- **tablas sin RLS** ← lo crítico: explotable con la anon key, que es **pública por diseño**
- funciones `SECURITY DEFINER` con `search_path` mutable → escalada de privilegios
- extensiones en `public`

También por CLI: `supabase db advisors --linked --type security`

## 5. Netlify

`Site settings → Build & deploy → Deploy notifications`

- ✅ Notificación **solo de FALLO**. La de éxito es ruido: decenas de mails que se terminan
  filtrando — y el día que falle, también se filtra.

## 6. GitHub — Environment `APK` (solo si el proyecto compila Android)

`Settings → Environments → New environment` → nombre **`APK`**.

⚠️ El nombre importa: el workflow declara `environment: APK`. **Sin el Environment, el job ⊥ ve
ningún secret** y falla con variables vacías, ⊥ con un error que diga qué falta.

Secrets que van adentro:

| Secret | Qué es |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | el keystore `.jks` en base64 (`base64 -w0 release.keystore`) |
| `ANDROID_KEYSTORE_PASSWORD` | contraseña del keystore |
| `ANDROID_KEY_ALIAS` | alias de la clave |
| `ANDROID_KEY_PASSWORD` | contraseña de la clave |
| `VITE_*` | las que la app necesita **en build time** |

### 🔴 El keystore: perderlo es irreversible

Android identifica una app por **la firma**, ⊥ por el nombre. Perder el keystore significa que
**⊥ podés volver a publicar una actualización** de esa app: hay que subir una app nueva, con otro
id, y **los usuarios instalados ⊥ se enteran**. Es pérdida de datos, ⊥ una molestia.

- Guardarlo en **dos lugares** que ⊥ sean esta máquina (gestor de contraseñas + otro).
- La copia en GitHub Secrets **⊥ cuenta como backup**: ⊥ se puede leer de vuelta.
- Infisical **sí** cuenta como una de las dos (se puede leer de vuelta): cómo subirlo, en qué carpeta y
  cómo verificar que se recupera → `guarnold-hub/base-proyectos/docs/guides/gestion-de-secretos.md` §Files (guía del hub).
- Anotar también alias y contraseñas: un keystore sin su contraseña es igual de inútil.

## 7. Play Store — internal testing

Hasta **100 testers por email**, ⊥ aparece en búsquedas ni en el catálogo público.

⚠️ **La app tiene que estar en Play Store igual** para instalarse por esta vía: "canal cerrado" ⊥
significa "sin publicar". El APK del CI sirve para instalar **a mano** (`adb install`), que es otro
camino y ⊥ necesita cuenta de desarrollador.

---

## 8. Herramientas del repo (una vez, después de crear el proyecto)

Lo hace quien instala el repo, y falla ruidoso si falta algo. En un repo con app, los pasos 1 a 3 van antes de la sección 9.

1. **Entorno**: correr `pwsh -File tools/scripts/verificar-entorno.ps1` (sin PowerShell 7: `powershell -ExecutionPolicy Bypass -File tools/scripts/verificar-entorno.ps1`). Detalle en [`ENTORNO.md`](ENTORNO.md). Si falta algo obligatorio, resolverlo antes.
2. **Puerto del dev server** (solo apps): elegir uno libre en `guarnold-hub/PUERTOS.md`, anotarlo ahí y ponerlo en `puerto-dev.ts`. Windows reserva rangos enteros: si `npm run dev` da `EACCES`, mirar `netsh interface ipv4 show excludedportrange protocol=tcp` y elegir otro.
3. **Dependencias** (solo apps): `npm install`. También activa el pre-commit (script `prepare`, husky), que pide **gitleaks** en el PATH (`winget install gitleaks`): si no está, falla a propósito. Commitear `package-lock.json`.
4. **Cabeceras de seguridad** (solo apps): copiar `tools/headers/_headers` a `public/_headers` y completar `connect-src` e `img-src` (sin Supabase, quitar esos orígenes). Crear también `public/_redirects` con la línea `/* /index.html 200`: sin ella, un link directo a una ruta da 404. El pre-commit falla mientras falte alguno de los dos. Si el sitio no se va a publicar, borrar `tools/headers/` y sus líneas de `package.json`.
5. **Supabase MCP** (solo si el repo usa Supabase): seguir `tools/mcp/supabase/README.md` (variables `.env` + aprobar con `/mcp`). Solo se registra el MCP de **producción en solo lectura**.
6. **`.gitignore`**: verificar que `.env` esté ignorado y que tenga `.claude/settings.local.json`.
7. **Hook de migraciones** (solo Supabase): requiere `git-bash` + `python3` en el PATH. Si no, invocar el agente `revisor-migraciones` a mano.
8. **Lint** (solo apps): `eslint.config.js` ya extiende `eslint.config.base.js`; lo propio del proyecto va en el primero.
9. **VS Code** (solo apps): `.vscode/settings.json` trae `formatOnSave` comentado. La config propia (SonarLint, `cSpell.words`) va en el bloque `[COMPLETAR POR PROYECTO]`; en `cSpell.words`, solo términos de este proyecto.
10. **Versionado** (solo apps): seguir [`VERSIONADO.md`](VERSIONADO.md) (workflows, `package.json`/`metadata.json`, permisos de Actions, componente de versión). Si el repo es **público**, no puede llamar a los workflows del hub (es privado): `create-tag-on-merge.yml` y `desplegar-supabase.yml` van como copia completa de `guarnold-hub/.github/workflows/`, y el repo se marca con `"publico": true` en `guarnold-hub/tools/proyectos-guarnote.json`.

## 9. Registro de UI (solo apps)

Los componentes y el estilo base se instalan desde el checkout del hub, y **hasta hacerlo `npm run dev` y `npm run build`
fallan**: `src/index.css` importa un archivo que todavía no existe. No hay credenciales que pedir; sí hace falta red y que
el hub esté en `../../guarnold-hub`. Qué es y cómo se actualiza: `guarnold-hub/base-proyectos/docs/guides/registro-de-ui.md`.

Desde la raíz del repo, con las dependencias ya instaladas (sección 8, paso 3):

1. **Versión del registro**. El primer comando dice el tag; el segundo, con ese tag, no tiene que imprimir nada:

   ```bash
   git -C ../../guarnold-hub describe --tags --match "ui-v*" --abbrev=0
   git -C ../../guarnold-hub diff --stat <tag> -- ui-registro/public/r
   ```

2. **Instalar los ítems de partida**: el estilo base, el botón, la confirmación y los estados de toda consulta.

   ```bash
   npx shadcn@4.24.1 add ../../guarnold-hub/ui-registro/public/r/estilo-base.json ../../guarnold-hub/ui-registro/public/r/button.json ../../guarnold-hub/ui-registro/public/r/alert-dialog.json ../../guarnold-hub/ui-registro/public/r/estado-error.json ../../guarnold-hub/ui-registro/public/r/estado-vacio.json ../../guarnold-hub/ui-registro/public/r/esqueleto-lista.json --overwrite --yes
   npm dedupe
   npm ls @radix-ui/react-dismissable-layer
   ```

   El último tiene que mostrar una sola versión.

3. **Tema**. Si existe `tema-m3.json` (Material You): comprobar que la semilla esté puesta, correr `npm run tema:generar` e
   instalar la fuente común con `npm install @fontsource-variable/roboto-flex`. Importarla en `src/main.tsx`, antes de
   `./index.css`, y ponerla primera en `src/styles/tipografia.css`:
   `--md-font: 'Roboto Flex Variable', 'Roboto', system-ui, sans-serif;`. Las pantallas se arman con la skill `material-you`.
   Si no, `src/styles/tema.css` ya trae un tema neutro que se reemplaza según `docs/diseno.md`.

   **Modo oscuro**: el tema lo define, pero no se activa solo. Decidir la fila «Modo claro / oscuro» de `docs/diseno.md` y
   aplicar lo que le toca en la guía, «El modo oscuro». Sin eso, la app queda siempre en claro. Con selector, el ítem
   `selector-tema` se instala como los del paso 2 y se suma al lock del paso 4.

4. **Formatear y generar el lock**, con el tag del paso 1:

   ```bash
   npx prettier --write src
   node tools/scripts/verificar-registro.mjs --generar --tag <tag> estilo-base button alert-dialog estado-error estado-vacio esqueleto-lista
   ```

5. **Comprobar**:

   ```bash
   npm run verificar:registro
   npm run typecheck
   npm run lint
   npm test
   npm run build
   npm run verificar:bundle
   ```

6. **Commitear** `package.json`, `package-lock.json`, `registro.lock.json`, todo lo nuevo y lo cambiado en `src/` (los
   componentes, `main.tsx` y `styles/`), `docs/diseno.md` y, si cambiaron, `tema-m3.json` e `index.html`. De la sección 8
   quedan `puerto-dev.ts` y `public/`. Después, `git status` no tiene que mostrar nada.

7. **Catálogo de la app y estados de consulta**: seguir `tools/stories/README.md` (sección «Al instalar»), y copiar
   `tools/errores/` y `tools/react/ErrorBoundary.tsx` según su `README.md`. Es el piso de toda app: va antes de la primera
   pantalla que traiga datos.

## 10. Al publicar el sitio (solo apps)

El `index.html` nace con `<meta name="robots" content="noindex" />`: la app no aparece en los buscadores y nadie le pide los
metadatos de un sitio público. **Olvidarse de sacarlo no rompe nada**: el sitio anda, y no lo encuentra nadie.

1. **Decidir si el sitio se tiene que encontrar.** Si se usa solo con cuenta, el `noindex` queda y no hay nada más que hacer.
2. **Si es público**: borrar esa etiqueta y su comentario, y completar `description`, `canonical` y los `og:*` con el dominio y
   la imagen reales. Qué va en cada uno: `guarnold-hub/base-proyectos/docs/guides/seo-y-open-graph.md`, §1 y §2. `robots.txt` y `sitemap.xml`: §3.
3. **Comprobar**: `npm run verificar:seo` termina sin errores y **sin el aviso de `noindex`**.
4. **Con el sitio publicado**, este comando no tiene que imprimir nada:

   ```bash
   curl -sSiL https://<dominio>/ | grep -i noindex
   ```

   La tarjeta que se ve al compartir el link se prueba con los validadores de la misma guía, §6.
