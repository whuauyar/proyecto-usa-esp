import Company from '#models/company'
import User from '#models/user'
import PortfolioCategory from '#models/portfolio_category'
import CompanyDocumentText from '#models/company_document_text'

/**
 * Datos de la empresa BBB Quality Painting LLC, compartidos por el seeder de desarrollo
 * (db:seed) y la puesta en marcha de producción (node ace setup:production).
 * Todo es idempotente y no pisa lo que la empresa edite después.
 */
export const BBB_COMPANY = {
  slug: 'bbb-quality-painting',
  name: 'BBB Quality Painting LLC',
  legalName: 'BBB Quality Painting LLC',
  primaryColor: '#1F5C99',
  secondaryColor: '#F2A900',
  phone: '401-632-1879',
  whatsappNumber: '401-632-1879',
  licenseInfo: 'License & Insurance RI',
  industry: 'Painting',
  address: 'Rhode Island, USA',
  defaultLocale: 'en',
  timezone: 'America/New_York',
  logoBackground: 'dark',
  isActive: true,
} as const

/**
 * Textos de ejemplo del invoice de BBB. BBB debe revisarlos antes de usarlos.
 * Solo se crean si no existen: el seeder no pisa lo que la empresa edite.
 */
export const BBB_INVOICE_TEXTS = {
  en: {
    header_note: 'Thank you for choosing BBB Quality Painting LLC.',
    payment_terms:
      'Payment is due within 15 days of the invoice date. Please make checks payable to BBB Quality Painting LLC.',
    warranty:
      'All labor is warranted for 1 year from the completion date against peeling, blistering and flaking caused by workmanship. Material defects are covered by the manufacturer warranty.',
    terms:
      'Any change to the agreed scope of work must be approved in writing and may change the final price.',
    notes: 'If you have any questions about this invoice, contact us at 401-632-1879.',
    footer: 'Licensed & Insured in RI · 401-632-1879',
  },
  es: {
    header_note: 'Gracias por elegir a BBB Quality Painting LLC.',
    payment_terms:
      'El pago vence a los 15 días de la fecha del invoice. Los cheques deben emitirse a nombre de BBB Quality Painting LLC.',
    warranty:
      'La mano de obra tiene garantía de 1 año desde la fecha de terminación contra descascarado, ampollas y desprendimientos causados por la ejecución. Los defectos del material los cubre la garantía del fabricante.',
    terms:
      'Cualquier cambio en el alcance acordado debe aprobarse por escrito y puede modificar el precio final.',
    notes: 'Si tiene dudas sobre este invoice, llámenos al 401-632-1879.',
    footer: 'Con licencia y seguro en RI (Licensed & Insured in RI) · 401-632-1879',
  },
} as const

/** Textos de los presupuestos de BBB, tomados de sus Excel (Billing Statement) */
export const BBB_ESTIMATE_TEXTS = {
  en: {
    payment_terms: 'Terms: Balance due upon receiving quote',
    reminder: 'Reminder: Please include the statement number on your check.',
  },
  es: {
    payment_terms: 'Condiciones: saldo a pagar al recibir el presupuesto',
    reminder: 'Recordatorio: incluya el número de presupuesto en su cheque.',
  },
} as const

/** Categorías del portafolio de BBB */
export const BBB_CATEGORIES = [
  { slug: 'interior', nameEs: 'Interior', nameEn: 'Interior' },
  { slug: 'exterior', nameEs: 'Exterior', nameEn: 'Exterior' },
  { slug: 'reparaciones', nameEs: 'Reparaciones', nameEn: 'Repairs' },
  { slug: 'puertas-y-molduras', nameEs: 'Puertas y molduras', nameEn: 'Doors & trim' },
]

/**
 * Crea la empresa BBB si falta (la ficha solo se rellena al crearla), sus textos de documentos
 * y categorías si faltan. Devuelve la empresa.
 */
export async function ensureBbbCompany() {
  const company = await Company.firstOrCreate({ slug: BBB_COMPANY.slug }, { ...BBB_COMPANY })

  for (const [documentType, all] of [
    ['invoice', BBB_INVOICE_TEXTS],
    ['estimate', BBB_ESTIMATE_TEXTS],
  ] as const) {
    for (const [locale, texts] of Object.entries(all)) {
      for (const [key, content] of Object.entries(texts as Record<string, string>)) {
        await CompanyDocumentText.firstOrCreate(
          { companyId: company.id, documentType, key: key as any, locale: locale as any },
          { content }
        )
      }
    }
  }

  for (const [position, cat] of BBB_CATEGORIES.entries()) {
    await PortfolioCategory.firstOrCreate(
      { companyId: company.id, slug: cat.slug },
      { nameEs: cat.nameEs, nameEn: cat.nameEn, position, isActive: true }
    )
  }
  return company
}

/**
 * Crea un usuario si no existe. Si ya existe, solo cambia la contraseña con resetPassword
 * (así reiniciar el servicio no pisa una contraseña cambiada desde la app).
 */
export async function ensureUser(
  email: string,
  attrs: {
    fullName: string
    password: string
    role: 'superadmin' | 'company_admin'
    companyId: number | null
  },
  { resetPassword = false } = {}
) {
  const existing = await User.findBy('email', email.toLowerCase())
  if (!existing) {
    return {
      user: await User.create({
        ...attrs,
        email: email.toLowerCase(),
        locale: 'en',
        isActive: true,
      }),
      created: true,
    }
  }
  if (resetPassword) {
    existing.password = attrs.password
    await existing.save()
  }
  return { user: existing, created: false }
}
