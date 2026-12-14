import CompanyDocumentText from '#models/company_document_text'
import type Company from '#models/company'

/** Cláusulas editables de pre-contratos y contratos (Textos de documentos) */
export const CLAUSE_KEYS = [
  'scope_intro',
  'payment_terms',
  'timeline_note',
  'responsibilities_client',
  'responsibilities_contractor',
  'termination',
  'legal_notices',
  'signature_note',
] as const
export type ClauseKey = (typeof CLAUSE_KEYS)[number]
type Kind = 'pre_contract' | 'contract'
type Locale = 'es' | 'en'

/**
 * Textos por defecto (los del modelo "Construction Contract" y su traducción).
 * Una empresa los sustituye en Textos de documentos; un campo vacío vuelve al defecto.
 * En "termination", {days} se reemplaza por los días de aviso (o una línea en blanco).
 */
const BASE: Record<Locale, Record<ClauseKey, string>> = {
  en: {
    scope_intro: 'The contractor agrees to furnish all labor, materials, and equipment to complete the following work:',
    payment_terms: 'Payment will be made in the following manner:',
    timeline_note: "subject to delays beyond Contractor's control.",
    responsibilities_client: 'Give access to site, make timely payments, and notify changes promptly.',
    responsibilities_contractor: 'Finish on time, follow codes, ensure safety, and supply necessary tools/materials.',
    termination: "Either party may end this agreement with {days} days' written notice.",
    legal_notices: '',
    signature_note: 'By signing below, both parties agree to the terms of this contract.',
  },
  es: {
    scope_intro: 'El contratista se compromete a proporcionar toda la mano de obra, los materiales y el equipo necesarios para realizar el siguiente trabajo:',
    payment_terms: 'El pago se realizará de la siguiente manera:',
    timeline_note: 'sujeto a demoras ajenas al control del Contratista.',
    responsibilities_client: 'Dar acceso a la obra, pagar a tiempo y avisar de los cambios con prontitud.',
    responsibilities_contractor: 'Terminar a tiempo, cumplir los códigos, garantizar la seguridad y aportar las herramientas y materiales necesarios.',
    termination: 'Cualquiera de las partes puede dar por terminado este acuerdo con {days} días de aviso por escrito.',
    legal_notices: '',
    signature_note: 'Al firmar, ambas partes aceptan los términos de este contrato.',
  },
}

const PRE_CONTRACT: Record<Locale, Partial<Record<ClauseKey, string>>> = {
  en: {
    signature_note:
      'This pre-contract records the preliminary agreement between the parties. The final terms will be set out in the construction contract.',
  },
  es: {
    signature_note:
      'Este pre-contrato recoge el acuerdo preliminar entre las partes. Los términos definitivos se fijarán en el contrato de obra.',
  },
}

export function defaultClauses(kind: Kind, locale: Locale): Record<ClauseKey, string> {
  return { ...BASE[locale], ...(kind === 'pre_contract' ? PRE_CONTRACT[locale] : {}) }
}

/** Todos los textos por defecto (para mostrarlos de ejemplo en Textos de documentos) */
export function allDefaultClauses() {
  const out: Record<Kind, Record<Locale, Record<ClauseKey, string>>> = {
    pre_contract: { en: defaultClauses('pre_contract', 'en'), es: defaultClauses('pre_contract', 'es') },
    contract: { en: defaultClauses('contract', 'en'), es: defaultClauses('contract', 'es') },
  }
  return out
}

/** Cláusulas vigentes de la empresa: sus textos y, si faltan, los textos por defecto */
export async function resolveClauses(company: Company, kind: Kind, locale: Locale) {
  const rows = await CompanyDocumentText.query()
    .where('company_id', company.id)
    .where('document_type', kind)
    .where('locale', locale)
    .whereIn('key', [...CLAUSE_KEYS, 'footer'])
  const clauses: Record<string, string> = { ...defaultClauses(kind, locale) }
  for (const row of rows) clauses[row.key] = row.content
  return clauses as Record<ClauseKey, string> & { footer?: string }
}
