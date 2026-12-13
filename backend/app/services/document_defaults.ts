import CompanyDocumentText from '#models/company_document_text'
import type { DocumentTextKey } from '#models/company_document_text'
import type Company from '#models/company'

/**
 * Textos por defecto (terms, reminder, notes...) para un documento nuevo,
 * sacados de los "Textos de documentos" de la empresa. Para presupuestos se
 * usan los de tipo 'estimate' y, si faltan, los de 'invoice'.
 */
export async function documentDefaults(
  company: Company,
  documentType: 'estimate' | 'invoice',
  locale?: 'es' | 'en'
) {
  const lang = locale ?? (company.defaultLocale as 'es' | 'en')
  const rows = await CompanyDocumentText.query()
    .where('company_id', company.id)
    .whereIn('document_type', documentType === 'estimate' ? ['estimate', 'invoice'] : ['invoice'])
    .where('locale', lang)

  const pick = (key: DocumentTextKey) =>
    rows.find((r) => r.documentType === documentType && r.key === key)?.content ??
    rows.find((r) => r.key === key)?.content ??
    null

  return {
    termsText: pick('payment_terms') ?? pick('terms'),
    reminderText: pick('reminder'),
    headerNote: pick('header_note'),
    footer: pick('footer'),
    warranty: pick('warranty'),
    notes: pick('notes'),
  }
}
