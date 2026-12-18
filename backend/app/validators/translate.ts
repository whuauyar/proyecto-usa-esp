import vine from '@vinejs/vine'
import { TRANSLATE_MAX_LENGTH } from '#services/translation_service'

/**
 * POST /translate  { text, target?: 'en' | 'es' }
 * Sin target se detecta el idioma y se traduce al otro.
 */
export const translateValidator = vine.create({
  text: vine.string().trim().minLength(1).maxLength(TRANSLATE_MAX_LENGTH),
  target: vine.enum(['en', 'es'] as const).optional(),
})
