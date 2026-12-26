# mangueando

App para decidir qué hacer con tu plata en Argentina: si conviene pagar en cuotas o en efectivo, y cuánto rinde cada alternativa de inversión.

> **Estado: en diseño.** El repo tiene la teoría, las decisiones y la base técnica. Las dos herramientas todavía no están programadas.

## Funcionalidades previstas

- **Cuota o efectivo**: compara el precio de contado contra las cuotas y dice qué conviene y por cuánto. Muestra la tasa escondida en el financiamiento, también cuando se anuncia «sin interés».
- **Simulador de rendimientos y préstamos**: compara día a día cuenta remunerada, plazo fijo, plazo fijo UVA, dólar y préstamo, con aportes, inflación y riesgo de impago.
- **Datos al día**: inflación y dólar precargados desde el Banco Central, siempre editables. Las tasas las cargás vos.
- **Sin cuenta**: la configuración y los escenarios quedan en tu dispositivo.

Es una herramienta de cálculo, no asesoramiento financiero.

## Stack

- React 19, TypeScript y Vite
- Tailwind 4 con componentes propios sobre Radix, y un tema Material You
- Vitest para las pruebas

## Uso

Pide Node 22 o superior.

```bash
npm install
npm run dev     # http://localhost:5183
npm test
npm run build
```

## Estructura

```
docs/         teoría, fórmulas y diseño
plans/        qué se va a construir y por qué
referencia/   el simulador original, de solo lectura
src/          la app
tests/        pruebas
```

## Docs

- [Dominio](docs/dominio.md): conceptos, instrumentos y de dónde salen los datos.
- [Cálculos](docs/calculos.md): las fórmulas y los casos de prueba.
- [Diseño](docs/diseno.md): el tema y la navegación.
- [Plan de la primera versión](plans/PRIMERA-VERSION-2026-12.md): alcance, decisiones y orden de trabajo.
- [AGENTS.md](AGENTS.md): reglas para trabajar en el repo con agentes de IA.

## Licencia

[MIT](LICENSE)
