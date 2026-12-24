import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'

import es from './locales/es.json'
import en from './locales/en.json'

/**
 * Idioma base = **es**. ⊥ es una preferencia: es el idioma en el que están escritos los textos
 * originales de la app ∴ es el único que se sabe completo.
 */
export const IDIOMA_BASE = 'es' as const
export const IDIOMAS = ['es', 'en'] as const
export type Idioma = (typeof IDIOMAS)[number]

export const recursos = {
  es: { translation: es },
  en: { translation: en },
} as const

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: recursos,
    fallbackLng: IDIOMA_BASE,
    supportedLngs: [...IDIOMAS],

    // NOTA: acá estuvo `nonExplicitSupportedLngs: true`, puesto por el motivo habitual ("sin esto
    // `en-US` ⊥ matchea con `en`"). Se probó y **⊥ hacía falta**: el test de `en-US` pasa igual
    // sin la opción. Se sacó en vez de dejarla "por las dudas" — config cuyo efecto ⊥ se puede
    // demostrar es la misma clase de problema que un test que nunca falla.
    // El comportamiento queda fijado por `tests/unit/i18n/cambio-de-idioma.test.tsx`: si una
    // versión futura de i18next lo cambia, el test avisa.

    interpolation: {
      // React ya escapa todo lo que renderiza. Escapar de nuevo convierte "Café" en "Caf&eacute;".
      escapeValue: false,
    },

    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      // [FILL PER PROJECT] usar el prefijo propio del repo
      lookupLocalStorage: 'app-idioma',
    },

    // En dev, una clave faltante tiene que gritar. En prod ⊥: mostrar la clave cruda al usuario
    // es peor que mostrar el texto en el idioma base, que es lo que hace `fallbackLng`.
    saveMissing: false,
    missingKeyHandler: import.meta.env.DEV
      ? (_lng, _ns, key) => console.error(`[i18n] falta la clave: ${key}`)
      : undefined,
  })

export default i18n
