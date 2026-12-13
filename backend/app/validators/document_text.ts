import vine from '@vinejs/vine'
import {
  DOCUMENT_TEXT_KEYS,
  DOCUMENT_TEXT_MAX_LENGTH,
  DOCUMENT_TYPES,
} from '#models/company_document_text'

/**
 * PUT .../document-texts
 * { texts: [{ documentType, key, locale, content }] }
 * Un content vacío elimina ese texto.
 */
export const updateDocumentTextsValidator = vine.create({
  texts: vine
    .array(
      vine.object({
        documentType: vine.enum(DOCUMENT_TYPES),
        key: vine.enum(DOCUMENT_TEXT_KEYS),
        locale: vine.enum(['es', 'en'] as const),
        content: vine.string().trim().maxLength(DOCUMENT_TEXT_MAX_LENGTH).optional(),
      })
    )
    .maxLength(DOCUMENT_TYPES.length * DOCUMENT_TEXT_KEYS.length * 2),
})
