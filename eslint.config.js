/**
 * ESLint del proyecto = la base compartida (`eslint.config.base.js`, copiada de la plantilla).
 * Lo propio de cada proyecto va DEBAJO de `...base`, nunca editando la base: si la base cambia
 * en la plantilla, se re-copia y este archivo queda intacto.
 */
import base from './eslint.config.base.js'

export default [...base]
