import { CompanyDocumentTextSchema } from '#database/schema'

export const DOCUMENT_TYPES = ['estimate', 'invoice', 'pre_contract', 'contract'] as const
export const DOCUMENT_TEXT_KEYS = [
  'header_note',
  'terms',
  'payment_terms',
  'warranty',
  'notes',
  'footer',
  'reminder',
  // Cláusulas de pre-contratos y contratos
  'scope_intro',
  'responsibilities_client',
  'responsibilities_contractor',
  'termination',
  'timeline_note',
  'legal_notices',
  'signature_note',
  // Plantillas para enviar presupuestos e invoices
  'email_subject',
  'email_body',
  'whatsapp_body',
] as const
export const DOCUMENT_TEXT_MAX_LENGTH = 5000

export type DocumentType = (typeof DOCUMENT_TYPES)[number]
export type DocumentTextKey = (typeof DOCUMENT_TEXT_KEYS)[number]

/**
 * Texto de un documento (invoice, pre-contrato, contrato) de una empresa.
 */
export default class CompanyDocumentText extends CompanyDocumentTextSchema {
  declare documentType: DocumentType
  declare key: DocumentTextKey
  declare locale: 'es' | 'en'
}
