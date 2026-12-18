export type Lang = 'es' | 'en'

/** Proveedor de traducción intercambiable (DeepL, MyMemory, Anthropic; uno simulado en las pruebas). */
export interface TranslationProvider {
  translate(text: string, source: Lang, target: Lang): Promise<string>
}

/** Falta la clave o el proveedor no está configurado: la ruta responde 503. */
export class TranslationNotConfiguredError extends Error {}

/** El proveedor respondió con error o sin texto: la ruta responde 502. */
export class TranslationFailedError extends Error {}

/** Se agotó la cuota gratis del proveedor: la ruta responde 429. */
export class TranslationQuotaError extends Error {}
