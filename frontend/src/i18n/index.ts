import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import es from './locales/es.json'
import en from './locales/en.json'

export const LANGUAGES = ['en', 'es'] as const
export type Language = (typeof LANGUAGES)[number]
export const DEFAULT_LANGUAGE: Language = 'en'

/**
 * Inglés por defecto. Solo cambia si el usuario eligió otro idioma con el selector
 * (se guarda en localStorage). El idioma del navegador no se usa.
 * La clave antigua 'lang' se guardaba sola al abrir la web, sin que nadie eligiera
 * nada, así que se descarta.
 */
const CHOICE_KEY = 'ui-language'
localStorage.removeItem('lang')

export function savedLanguage(): Language | null {
  const value = localStorage.getItem(CHOICE_KEY)
  return (LANGUAGES as readonly string[]).includes(value ?? '') ? (value as Language) : null
}

/** Cambia el idioma y lo recuerda como elección del usuario. */
export function chooseLanguage(lng: Language) {
  localStorage.setItem(CHOICE_KEY, lng)
  return i18n.changeLanguage(lng)
}

i18n.use(initReactI18next).init({
  resources: { es: { translation: es }, en: { translation: en } },
  lng: savedLanguage() ?? DEFAULT_LANGUAGE,
  fallbackLng: DEFAULT_LANGUAGE,
  supportedLngs: LANGUAGES,
  nonExplicitSupportedLngs: true,
  interpolation: { escapeValue: false },
})

i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng
})
document.documentElement.lang = i18n.resolvedLanguage ?? DEFAULT_LANGUAGE

export default i18n
