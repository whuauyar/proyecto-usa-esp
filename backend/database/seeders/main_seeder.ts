import { BaseSeeder } from '@adonisjs/lucid/seeders'
import env from '#start/env'
import Company from '#models/company'
import User from '#models/user'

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
  }
}
