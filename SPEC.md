# SPEC — mangueando

> Estado vivo del proyecto: objetivo, restricciones, interfaces, invariantes globales.
> Mutador único: skill `cavekit-spec`. Gramática: `.claude/skills/cavekit-spec-encoding/SKILL.md`.
> Símbolos: → becomes · ∀ todo · ∃ existe · ! debe · ? opcional · ⊥ nunca/prohibido · ∈/∉ in/not in · ≤/≥ · & y · | o · § sección.

## §G GOAL
App finanzas personales AR. 2 herramientas, 1 motor: simulador rendimientos+préstamos & «cuota o efectivo».
Estado: primera versión completa en `dev`, ⊥ publicada. Plan: `plans/PRIMERA-VERSION-2026-12.md`.

## §C CONSTRAINTS
- Stack: React 19 + Vite + Tailwind 4 + registro de UI del hub (shadcn/Radix, lucide). Tema: `docs/diseno.md`.
- ⊥ backend, ⊥ cuenta. Datos usuario = `localStorage` del dispositivo + export/import JSON.
- Mobile-first, bottom nav mobile / sidebar desktop. Modo claro|oscuro: `docs/diseno.md`.
- PWA instalable, usable sin red. Netlify, `noindex`.
- Fechas: solo `src/lib/fechas.ts`. ⊥ `new Date(string)` directo.
- Repo público: ⊥ secretos, ⊥ datos personales, ⊥ nombres de otros proyectos.

## §I INTERFACES
- modulo: `src/motor/` → puro: tasas, instrumentos, simulador, cuotas. ⊥ DOM|React|red.
- modulo: `src/datos/` → fuentes externas + caché local. Valida con Zod.
- modulo: `src/guardado/` → `localStorage` versionado + export/import. Única puerta a datos usuario.
- modulo: `src/estado/` → tienda + `useApp()`. Pantallas leen & cambian por acá.
- rutas: `/cuotas`, `/simulador`, `/supuestos`.
- storage: `mangueando:v1` → `{ version, supuestos, origenes, tasasComo, simulador, cuotas, escenarios[] }`. Ilegible → copia en `mangueando:v1:danado`.
- storage: `mangueando:bcra:v1` → último dato BCRA, vigencia 6 h.
- api: GET `https://api.bcra.gob.ar/estadisticas/v4.0/monetarias` → variables 4|27|29. Solo inflación & dólar.

## §V INVARIANTS
- V1: ∀ fórmula ∈ `src/motor/`. ⊥ cálculo en componente|hook.
- V2: ∀ prueba de cálculo → esperado = fórmula en la prueba. ⊥ copiar salida.
- V3: valores de referencia (`docs/calculos.md`) ⊥ cambian sin OK del owner.
- V4: veredicto cuotas = plata necesaria hoy vs contado. ⊥ depende de tasa implícita ni de inflación.
- V5: plata necesaria ⊥ depende de aportes|capital|duración del simulador.
- V6: interés devengado no cobrable ⊥ cuenta para pagar cuotas.
- V7: comparar tasas → efectiva 30 días. Anualizar → exponente 365/30 ∀ tasa, inflación incluida.
- V8: dólar = variación mensual. Precio día `d` ⊥ depende del horizonte.
- V9: dato externo → editable & con fecha. Valor manual ⊥ se pisa. Sin red → último guardado. Tasas & topes: ⊥ externos, siempre a mano.
- V10: tope de saldo vacío = sin tope. ⊥ leer como tope 0.
- V11: préstamo ∈ «cuota o efectivo» → apagado por defecto & aviso de impago.
- V12: `localStorage`|JSON importado → validar con Zod antes de usar. Inválido → avisar, ⊥ borrar.
