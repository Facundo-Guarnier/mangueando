# Learnings

> Memoria entre sesiones. Leer al inicio. Al cierre se guarda lo que cumple la regla y se avisa en una línea.
> Formato: 1 línea/aprendizaje, comprimido, ⊥ prosa.
>
>     - [YYYY-MM-DD] <contexto>: <aprendizaje>

- [2026-12-26] tests de pantallas: Simulador y Supuestos cargan diferido (recharts); la primera carga en Vitest tarda segundos → precargarlas en `beforeAll` y `testTimeout` mayor que el del `findBy*`.
- [2026-12-26] ejemplo del dominio (885.000 vs 12 cuotas de 83.333): las lecturas se contradicen solo con la cuenta activa; con plazo fijo al 27% las dos dan cuotas.
