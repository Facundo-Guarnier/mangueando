---
name: pr-fix
description: "Diagnostica y resuelve fallos en los checks de un Pull Request (CI/CD): corre localmente los mismos pasos del workflow, clasifica los fallos y los corrige con verificación final. Usala cuando el usuario diga que un PR o un workflow falló. NO usarla para fallos del pre-commit local (precommit-fix) ni para escribir tests nuevos (testing)."
---

# pr-fix

Protocolo para auditar, listar, preguntar y solucionar errores antes o durante la ejecución de un Pull Request a `main`.

## Communication
- Ultra-terse style.
- Only technical data. No prose.

## Mandatory Flow

### PASO 1 — Auditoría Local de PR (CI Mock)
Leer el workflow del PR en `.github/workflows/` (si ya corrió, el que falló) y correr en local los mismos pasos, en el mismo orden y
con los scripts del `package.json` del repo. Lo que el workflow no corre no se agrega, y ninguna carpeta de
tests se da por supuesta: qué entra en cada corrida lo dice `vitest.config` (o `vite.config`) y
`playwright.config`.

Si hay tests contra la base (RLS), la base local es la del server: `supa start`, nunca `supabase` ni un
Docker en la PC; sin acceso al server, preguntar si hay un Docker propio iniciado. Antes de un E2E, preguntar
si la app está corriendo.

### PASO 2 — Clasificar y Listar
Presentar al usuario la lista consolidada de fallos clasificados por nivel de severidad y origen:
- `🔴 CRITICAL`: Fallos de Tests (Unit/Int/RLS/E2E) o de build.
- `🟡 WARNING/ERROR`: Fallos de Tipado (TSC) o Lint/Style (ESLint/Prettier).

### PASO 3 — Preguntar e Interactuar
- Ante fallos de lógica (`🔴 CRITICAL`), presentar el error exacto y proponer 2-3 vías de solución.
- Solicitar confirmación del usuario antes de realizar refactors extensos en archivos de lógica de negocio o de base de datos.

### PASO 4 — Resolución Sistemática
1. **Correcciones automáticas**:
   - `npx prettier --write <archivos>`
   - `npx eslint --fix <archivos>`
2. **Correcciones manuales guiadas**:
   - Errores TSC: Arreglar contratos/interfaces sin usar `any`.
   - Tests: Ejecutar el test específico (`npx vitest run <test_file>`) con variables mockeadas para depurar.

### PASO 5 — Re-verificación
- Re-ejecutar únicamente los checks fallidos.
- Si todos están en verde (exit code `0`), reportar éxito.

## Strict Rules
- **Trazabilidad**: Todo archivo de test o story modificado/creado debe incluir `// Task: #YYYY-XXXX` al inicio.
- **Sin atajos**: Prohibido el uso de `// @ts-ignore`, `// @ts-nocheck` o `/* eslint-disable */` para evadir checks de PR.
- **Limpieza**: Remover cualquier archivo de test temporal (`trivial.test.ts`, etc.) o debuggers (`console.log`) antes de dar por cerrada la sesión.

## Trigger
- User mentions: "pr falló", "errors en pr", "test.yml falló", "CI/CD error", "/pr-fix".
