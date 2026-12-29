<img src="public/icono.svg" alt="" width="72" />

# Mangueando

App para decidir qué hacer con tu plata en Argentina: si conviene pagar en cuotas o en efectivo, y cuánto rinde cada alternativa de inversión.

> **Estado: primera versión funcionando en local.** Todavía no está publicada.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/cuotas-oscuro.webp" />
  <img src="docs/img/cuotas-claro.webp" alt="Cuota o efectivo: los datos de la compra a la izquierda y qué conviene a la derecha" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/simulador-oscuro.webp" />
  <img src="docs/img/simulador-claro.webp" alt="Simulador: cuánto queda en cada alternativa y su evolución en un gráfico" />
</picture>

## Funcionalidades

- **Cuota o efectivo**: compara el precio de contado contra las cuotas y dice qué conviene y por cuánto. Muestra la tasa escondida en el financiamiento, también cuando se anuncia «sin interés».
- **Simulador de rendimientos y préstamos**: compara día a día cuenta remunerada, plazo fijo, plazo fijo UVA, dólar y préstamo, con aportes, inflación y riesgo de impago.
- **Datos al día**: inflación y dólar precargados desde el Banco Central, siempre editables. Las tasas las cargás vos.
- **Escenarios**: guardás una compra o una simulación con sus tasas, y las pasás a otro dispositivo con un archivo.
- **Sin cuenta**: la configuración y los escenarios quedan en tu dispositivo.
- **Instalable**: se agrega al teléfono y funciona sin conexión.

Es una herramienta de cálculo, no asesoramiento financiero.

## Stack

- React 19, TypeScript y Vite
- Tailwind 4 con componentes propios sobre Radix, y un tema Material You
- Recharts para el gráfico y Zod para validar lo guardado y lo que llega de afuera
- Vitest y Playwright para las pruebas, y Ladle para el catálogo de componentes

## Uso

Pide Node 22 o superior.

```bash
npm install
npm run dev     # http://localhost:5183
npm test
npm run build
npm run test:pwa   # sin conexión y versión nueva, en un navegador
npm run ladle      # catálogo de componentes, http://localhost:61003
```

## Estructura

```
docs/         teoría, fórmulas, diseño y capturas
plans/        qué se va a construir y por qué
referencia/   el simulador original, de solo lectura
public/       íconos, service worker y redirecciones
src/          la app
tests/        pruebas
tools/        verificadores y piezas de la plantilla
```

## Docs

- [Dominio](docs/dominio.md): conceptos, instrumentos y de dónde salen los datos.
- [Cálculos](docs/calculos.md): las fórmulas y los casos de prueba.
- [Diseño](docs/diseno.md): el tema y la navegación.
- [Plan de la primera versión](plans/PRIMERA-VERSION-2026-12.md): alcance, decisiones y orden de trabajo.
- [AGENTS.md](AGENTS.md): reglas para trabajar en el repo con agentes de IA.

## Licencia

[MIT](LICENSE)
