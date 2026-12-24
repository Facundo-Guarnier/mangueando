# Referencia: el simulador original

Copia del simulador en HTML y JavaScript del que parte esta app, tomada el 2026-12-24. **Es de solo lectura**: no se corrige ni se importa desde `src/`.

Sirve para dos cosas:

- saber qué hace hoy cada opción, texto y vista que hay que llevar a la app nueva;
- comparar el motor nuevo contra `simulador-inversion/src/calc.js` en las pruebas.

`reglas-originales.md` son las reglas con las que se trabajaba en ese repo. Acá valen las de `AGENTS.md`.

```bash
node --test referencia/simulador-inversion/test/calc.test.js   # 17 pruebas, sin instalar nada
```
