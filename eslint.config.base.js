/**
 * ESLint base — React + Vite + TypeScript.
 *
 * ⚠️ Solo para repos de ESE stack. ⊥ imponerla donde no aplica (Python, forks que traen la suya):
 * una regla que ⊥ se puede cumplir en todos lados no se escribe como universal — el mismo criterio
 * que "lint limpio (donde esté configurado)".
 *
 * Uso en el repo:
 *
 *   // eslint.config.js
 *   import base from "./eslint.config.base.js";
 *   export default [
 *     ...base,
 *     { rules: { ...reglas propias del proyecto } },
 *   ];
 *
 * Deps: @eslint/js globals typescript-eslint eslint-config-prettier
 *       eslint-plugin-react-hooks eslint-plugin-react-refresh eslint-plugin-jsx-a11y
 *       eslint-plugin-sonarjs
 */
import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import eslintConfigPrettier from 'eslint-config-prettier'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import sonarjs from 'eslint-plugin-sonarjs'

/**
 * Regla local: prohíbe aserciones que ⊥ verifican nada.
 *
 * Por qué existe: `expect(x).toBe(x)` y `expect(true).toBe(true)` PASAN siempre. Un test así
 * aporta cobertura sin aportar garantía — es peor que no tenerlo, porque el número de cobertura
 * dice que esa línea está cubierta. Es el patrón típico cuando un test se escribe para llegar a
 * un porcentaje, o cuando un agente rellena un caso que ⊥ supo resolver.
 */
const localPlugin = {
  rules: {
    'no-trivial-assertions': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Forbid trivial assertions in tests like expect(x).toBe(x) or expect(true).toBe(true)',
        },
        schema: [],
      },
      create(context) {
        return {
          CallExpression(node) {
            const callee = node.callee
            if (callee.type !== 'MemberExpression') return

            const memberObj = callee.object
            const memberProp = callee.property

            if (
              memberObj.type === 'CallExpression' &&
              memberObj.callee.type === 'Identifier' &&
              memberObj.callee.name === 'expect'
            ) {
              const matchers = ['toBe', 'toEqual', 'toStrictEqual', 'toBeTypeOf', 'toBeInstanceOf']
              const expectArg = memberObj.arguments[0]
              if (!expectArg) return

              const sourceCode = context.sourceCode || context.getSourceCode()
              const expectText = sourceCode.getText(expectArg)

              if (memberProp.type === 'Identifier') {
                if (matchers.includes(memberProp.name)) {
                  const matcherArg = node.arguments[0]
                  if (!matcherArg) return
                  const matcherText = sourceCode.getText(matcherArg)

                  // Compara el TEXTO de ambos lados: si son idénticos, la aserción es tautológica.
                  if (expectText === matcherText) {
                    context.report({
                      node,
                      message: `Trivial assertion detected: expect(${expectText}).${memberProp.name}(${matcherText}) verifies nothing.`,
                    })
                  }
                } else if (memberProp.name === 'toBeTruthy' || memberProp.name === 'toBeFalsy') {
                  if (expectArg.type === 'Literal') {
                    context.report({
                      node,
                      message: `Trivial assertion detected: expect(${expectText}).${memberProp.name}() on literal value.`,
                    })
                  }
                }
              }
            }
          },
        }
      },
    },
  },
}

/**
 * Baja a "warn" las reglas ACTIVAS de un preset, conservando sus opciones.
 * Una regla puede venir como 'error' o como ['error', {...}]: hay que contemplar ambas.
 *
 * ⚠️ Las que el preset deja en 'off' se dejan en 'off'.
 *
 * La primera version mapeaba TODO a 'warn' y por lo tanto RE-ENCENDIA lo que el preset apagaba a
 * proposito. Caso real: `jsx-a11y/recommended` apaga 3 reglas, y una es `label-has-for`, que esta
 * DEPRECADA desde la v6.1 del plugin (la reemplaza `label-has-associated-control`, que ya esta
 * activa). Resultado: 12 warnings duplicados sobre los mismos <label>, de una regla que el propio
 * plugin declara sin mantenimiento.
 *
 * Un helper escrito para bajar el ruido estaba generandolo. La severidad 'off' es una DECISION del
 * preset, no un valor a normalizar.
 */
function aWarning(reglas) {
  const apagada = (valor) =>
    valor === 'off' ||
    valor === 0 ||
    (Array.isArray(valor) && (valor[0] === 'off' || valor[0] === 0))

  return Object.fromEntries(
    Object.entries(reglas).map(([nombre, valor]) => [
      nombre,
      apagada(valor) ? valor : Array.isArray(valor) ? ['warn', ...valor.slice(1)] : 'warn',
    ])
  )
}

/**
 * `react-hooks/set-state-in-render` mira lo mismo que `sonarjs/no-hook-setter-in-body`, pero llega con
 * eslint-plugin-react-hooks 7. Se pregunta al plugin instalado: con la 5 la de sonarjs es la única que lo mira.
 */
const REACT_HOOKS_MIRA_EL_RENDER = !['off', 0, undefined].includes(
  [reactHooks.configs.recommended.rules['react-hooks/set-state-in-render']].flat()[0]
)

/**
 * Las reglas de SonarQube para JS/TS, corriendo en el lint: gratis, sin tope de líneas, en la PC antes del
 * commit y en el PR a `main`. Reemplazan al análisis de SonarCloud, cuyo plan gratis admite 50 mil líneas
 * privadas en toda la cuenta.
 *
 * Quedan en ERROR las que señalan un bug o un riesgo: expresiones regulares que se cuelgan con una entrada
 * larga, claves escritas en el código, condiciones que nunca cambian, comandos armados con texto ajeno.
 * Se apagan las de abajo, medidas en el piloto (2026-12-28): 174 avisos y ningún bug entre ellos.
 *
 * ⚠️ Las que necesitan tipos (`null-dereference`, `deprecation`…) ⊥ dicen nada acá: este lint corre sin
 * tipos porque duplica el tiempo, y de `null` ya se ocupa `tsc`.
 */
const SONAR_APAGADAS = [
  // Estilo y tamaño: opinables, y empujan a partir código que se entiende.
  'cognitive-complexity',
  'no-nested-conditional',
  'no-nested-functions',
  'no-nested-template-literals',
  'no-nested-assignment',
  'regex-complexity',
  'void-use',
  // Marca la palabra «TODO» en español.
  'todo-tag',
  // Marca las listas de redes privadas que se usan justamente para bloquearlas.
  'no-hardcoded-ip',
  // Se cae (4.2.3, la última publicada): con `const [x] = useState(() => { const [a, b] = … })`, o sea un
  // `useState` sin sus dos nombres y otro par desarmado adentro, tira un TypeError y ese archivo queda sin
  // lintear. Se apaga SOLO donde react-hooks ya lo mira. Volver a encenderla cuando sonarjs lo arregle.
  ...(REACT_HOOKS_MIRA_EL_RENDER ? ['no-hook-setter-in-body'] : []),
]

const reglasSonar = {
  ...sonarjs.configs.recommended.rules,
  ...Object.fromEntries(SONAR_APAGADAS.map((regla) => [`sonarjs/${regla}`, 'off'])),
}

export default tseslint.config(
  {
    // Artefactos GENERADOS. Lintearlos tira cientos de errores sobre codigo minificado que nadie
    // escribio ni va a arreglar — y esconde los hallazgos reales entre el ruido.
    // (Real: `playwright-report/` solo aporto 156 `prefer-const` sobre bundles de una linea.)
    ignores: [
      'dist',
      'coverage',
      'playwright-report',
      'test-results',
      '.lighthouseci',
      'supabase/.temp',
      'android',
      'ios',
    ],
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
      'jsx-a11y': jsxA11y,
      local: localPlugin,
    },

    // El punto ciego de jsx-a11y: solo inspecciona elementos DOM en MINUSCULA. Un `onClick`
    // sobre un componente custom (`<Badge onClick>`, `<Card onClick>`) le resulta invisible
    // ∴ la regla existe, corre, y ⊥ dice nada — que es la peor forma de tener un linter.
    //
    // Este mapa le dice que HTML renderiza cada primitiva. Verificado: `<Badge onClick>` da
    // 2 warnings con el mapa y 0 sin el.
    //
    // Caso real que lo motivo: los chips del tech stack usaban `<Badge onClick>` como UNICA
    // forma de quitar una tecnologia — sin foco, sin Enter/Space. Se encontro a mano, barriendo
    // src/ a ojo, porque el linter ⊥ podia verlo.
    //
    // [AJUSTAR POR PROYECTO] son las primitivas de shadcn/ui. Si una envuelve otro elemento, o
    // si hay componentes propios con `onClick`, van aca. Un mapa incompleto ⊥ da error: vuelve
    // a callarse, en silencio.
    settings: {
      'jsx-a11y': {
        components: {
          Button: 'button',
          Badge: 'div',
          Card: 'div',
          CardHeader: 'div',
          CardContent: 'div',
          CardFooter: 'div',
        },
      },
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],

      // `any` apaga el chequeo de tipos justo donde más falta hace. Error, ⊥ warning:
      // un warning se acumula hasta volverse ruido de fondo que nadie lee.
      '@typescript-eslint/no-explicit-any': 'error',

      // Importes y variables sin usar: WARNING, ⊥ error. Es basura real que conviene ver, pero en
      // un repo existente son decenas de golpe y un `lint` que falla por eso ⊥ se corre mas.
      // `_` al principio = "sé que no lo uso" (parametros de callbacks, destructuring parcial).
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],

      // Ver el comentario de la regla arriba.
      'local/no-trivial-assertions': 'error',

      // Accesibilidad: atrapa en el editor lo mas comun y lo mas barato de arreglar ahi mismo.
      // TODAS en WARNING a proposito: en un repo existente, `recommended` en error tira cientos de
      // hallazgos de golpe y el resultado real es que alguien apaga la regla entera. En warning se
      // ven, se arreglan de a poco, y se suben a error cuando el conteo llegue a cero.
      // Se degradan en bloque: enumerarlas a mano se desactualiza en cuanto el plugin suma reglas.
      ...aWarning(jsxA11y.flatConfigs.recommended.rules),
    },
  },
  // Reglas de SonarQube: ver `SONAR_APAGADAS`. Sin los tests: ahí dieron 100 errores y ningún bug (`http://`
  // de mentira, expresiones regulares sobre textos propios).
  {
    files: ['**/*.{ts,tsx}'],
    ignores: ['tests/**', '**/__tests__/**', '**/*.{test,spec}.{ts,tsx}', '**/*.d.ts'],
    plugins: { sonarjs },
    rules: reglasSonar,
  },
  /**
   * 🔴 La notación interna de la metodología (`⊥` = no, `∴` = por lo tanto) **⊥ puede llegar a un
   * texto que ve el usuario**. Es cómoda en comentarios y docs, y se filtra sola: quien escribe
   * con ella todo el día la tipea también en un `<p>`.
   *
   * Medido en el piloto (2026-09-23): **9 textos visibles** con el símbolo —un toast, un estado de
   * error, «⊥ disponible.» en un widget— y **3 tests que lo AFIRMABAN**
   * (`toContain('⊥ se miraron')`) ∴ estaban verdes *porque* el bug estaba. Nadie lo vio: se
   * encontró mirando una captura de pantalla.
   *
   * Por AST y ⊥ con regex sobre el archivo: un string, un template y un texto de JSX son nodos
   * distintos de un comentario ∴ los comentarios siguen libres. Mutante verificado: los tres
   * casos en rojo, el comentario pasa.
   *
   * Solo `src/`: los tests, scripts y stories son texto para quien desarrolla, ⊥ para el usuario.
   * ⚠️ Los tests se excluyen por PATRÓN, ⊥ por carpeta: hay repos que los guardan dentro de `src/`
   * (`__tests__/`, `*.test.tsx`). La primera versión excluía solo `tests/` y en el segundo repo
   * dio 4 falsos positivos en títulos de `it(…)` — y una regla que grita por ruido se apaga.
   */
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: [
      'src/stories/**',
      'src/**/__tests__/**',
      'src/**/*.test.{ts,tsx}',
      'src/**/*.spec.{ts,tsx}',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...[
          'Literal[value=/[⊥∴]/]',
          'TemplateElement[value.raw=/[⊥∴]/]',
          'JSXText[value=/[⊥∴]/]',
        ].map((selector) => ({
          selector,
          message:
            'Notación interna (⊥ ∴) en un texto que puede ver el usuario. Escribilo en español llano.',
        })),
      ],
    },
  },
  // ! ÚLTIMO: apaga las reglas de estilo que chocan con Prettier. Si va antes, las reactiva
  // y quedan dos herramientas peleando por el mismo formato en cada guardado.
  eslintConfigPrettier
)
