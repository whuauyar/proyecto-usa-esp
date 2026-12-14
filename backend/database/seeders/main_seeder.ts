import { BaseSeeder } from '@adonisjs/lucid/seeders'
import env from '#start/env'
import Company from '#models/company'
import User from '#models/user'
import PortfolioCategory from '#models/portfolio_category'
import CompanyDocumentText from '#models/company_document_text'

/**
 * Textos de ejemplo del invoice de BBB. BBB debe revisarlos antes de usarlos.
 * Solo se crean si no existen: el seeder no pisa lo que la empresa edite.
 */
const BBB_INVOICE_TEXTS = {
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
const BBB_ESTIMATE_TEXTS = {
  en: {
    payment_terms: 'Terms: Balance due upon receiving quote',
    reminder: 'Reminder: Please include the statement number on your check.',
  },
  es: {
    payment_terms: 'Condiciones: saldo a pagar al recibir el presupuesto',
    reminder: 'Recordatorio: incluya el número de presupuesto en su cheque.',
  },
} as const

/**
 * Datos iniciales (idempotente: se puede correr varias veces).
 *   node ace db:seed
 */
export default class extends BaseSeeder {
  async run() {
    const superPassword = env.get('SEED_SUPERADMIN_PASSWORD') ?? '(definir SEED_SUPERADMIN_PASSWORD)'
    const adminPassword = env.get('SEED_COMPANY_ADMIN_PASSWORD') ?? '(definir SEED_COMPANY_ADMIN_PASSWORD)'

    await User.updateOrCreate(
      { email: 'admin@local.test' },
      {
        fullName: 'Super Admin',
        password: superPassword,
        role: 'superadmin',
        companyId: null,
        locale: 'es',
        isActive: true,
      }
    )

    const bbb = await Company.updateOrCreate(
      { slug: 'bbb-quality-painting' },
      {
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
        isActive: true,
      }
    )

    await User.updateOrCreate(
      { email: 'admin@bbbqualitypainting.test' },
      {
        fullName: 'BBB Admin',
        password: adminPassword,
        role: 'company_admin',
        companyId: bbb.id,
        locale: 'es',
        isActive: true,
      }
    )

    for (const [locale, texts] of Object.entries(BBB_INVOICE_TEXTS)) {
      for (const [key, content] of Object.entries(texts)) {
        await CompanyDocumentText.firstOrCreate(
          { companyId: bbb.id, documentType: 'invoice', key: key as any, locale: locale as any },
          { content }
        )
      }
    }
    for (const [locale, texts] of Object.entries(BBB_ESTIMATE_TEXTS)) {
      for (const [key, content] of Object.entries(texts)) {
        await CompanyDocumentText.firstOrCreate(
          { companyId: bbb.id, documentType: 'estimate', key: key as any, locale: locale as any },
          { content }
        )
      }
    }

    // Categorías del portafolio de BBB (solo se crean si faltan)
    const categories = [
      { slug: 'interior', nameEs: 'Interior', nameEn: 'Interior' },
      { slug: 'exterior', nameEs: 'Exterior', nameEn: 'Exterior' },
      { slug: 'reparaciones', nameEs: 'Reparaciones', nameEn: 'Repairs' },
      { slug: 'puertas-y-molduras', nameEs: 'Puertas y molduras', nameEn: 'Doors & trim' },
    ]
    for (const [position, cat] of categories.entries()) {
      await PortfolioCategory.firstOrCreate(
        { companyId: bbb.id, slug: cat.slug },
        { nameEs: cat.nameEs, nameEn: cat.nameEn, position, isActive: true }
      )
    }
  }
}
