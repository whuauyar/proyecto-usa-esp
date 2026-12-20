import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import es from './locales/es.json'
import en from './locales/en.json'

export const LANGUAGES = ['en', 'es'] as const
export type Language = (typeof LANGUAGES)[number]
export const DEFAULT_LANGUAGE: Language = 'en'

/**
 * Inglés por defecto. Solo cambia si el usuario eligió otro idioma con el selector.
 * El idioma del navegador o del teléfono no se usa.
 * La elección se guarda en localStorage y, como respaldo, en una cookie: hay WebView y
 * navegadores (modo privado, almacenamiento bloqueado) donde localStorage falla o lanza error.
 * La clave antigua 'lang' se guardaba sola al abrir la web, sin que nadie eligiera
 * nada, así que se descarta.
 */
const CHOICE_KEY = 'ui-language'

function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value)
}

function readCookie(): string | null {
  try {
    const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${CHOICE_KEY}=([^;]*)`))
    return match ? decodeURIComponent(match[1]) : null
  } catch {
    return null
  }
}

function writeCookie(lng: Language) {
  try {
    document.cookie = `${CHOICE_KEY}=${lng}; path=/; max-age=${60 * 60 * 24 * 365 * 2}; samesite=lax`
  } catch {
    /* sin cookies: el idioma vale hasta cerrar la app */
  }
}

try {
  localStorage.removeItem('lang')
} catch {
  /* almacenamiento no disponible */
}

export function savedLanguage(): Language | null {
  let value: string | null = null
  try {
    value = localStorage.getItem(CHOICE_KEY)
  } catch {
    /* almacenamiento no disponible */
  }
  if (isLanguage(value)) return value
  const fromCookie = readCookie()
  return isLanguage(fromCookie) ? fromCookie : null
}

/** Cambia el idioma y lo recuerda como elección del usuario. */
export function chooseLanguage(lng: Language) {
  try {
    localStorage.setItem(CHOICE_KEY, lng)
  } catch {
    /* almacenamiento no disponible: queda la cookie */
  }
  writeCookie(lng)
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
