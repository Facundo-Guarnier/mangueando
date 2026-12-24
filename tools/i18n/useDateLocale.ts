import { useTranslation } from 'react-i18next'
import { es, enUS } from 'date-fns/locale'
import type { Locale } from 'date-fns'

const LOCALES: Record<string, Locale> = { es, en: enUS }

/**
 * El locale de `date-fns` que corresponde al idioma activo.
 *
 * Existe porque las fechas son la parte de i18n que se olvida: se traducen los textos, y
 * `formatDistanceToNow(..., { locale: es })` sigue escribiendo **"hace 3 días"** en medio de una
 * pantalla en inglés. ⊥ hay error, ⊥ hay warning: simplemente queda mal.
 *
 * Es un hook y ⊥ una función suelta a propósito: leyendo `i18n.language` por fuera de React, el
 * componente ⊥ se vuelve a renderizar al cambiar de idioma y las fechas quedan en el anterior
 * hasta que algo más lo fuerce.
 */
export function useDateLocale(): Locale {
  const { i18n } = useTranslation()
  // `language` puede venir como "en-US"; los locales están indexados por el código corto.
  return LOCALES[i18n.language?.split('-')[0]] ?? es
}
