import { DocumentLinkSchema } from '#database/schema'
import type { SendableType } from '#models/document_send'

/** Enlace público de solo lectura al PDF de un documento (el token solo se guarda como hash) */
export default class DocumentLink extends DocumentLinkSchema {
  declare documentType: SendableType
}
