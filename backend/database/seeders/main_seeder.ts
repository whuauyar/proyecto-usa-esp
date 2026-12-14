import { BaseSeeder } from '@adonisjs/lucid/seeders'
import env from '#start/env'
import { ensureBbbCompany, ensureUser } from '#database/data/bbb'

/**
 * Datos de DESARROLLO (idempotente):   node ace db:seed
 *
 * Crea las cuentas de prueba locales con las contraseñas de SEED_SUPERADMIN_PASSWORD y
 * SEED_COMPANY_ADMIN_PASSWORD (en backend/.env, que no se sube a git). No corre en producción:
 * allí se usa `node ace setup:production`.
 */
export default class extends BaseSeeder {
  static environment = ['development', 'testing']

  async run() {
    const superPassword = env.get('SEED_SUPERADMIN_PASSWORD')
    const adminPassword = env.get('SEED_COMPANY_ADMIN_PASSWORD')
    if (!superPassword || !adminPassword) {
      throw new Error(
        'Faltan SEED_SUPERADMIN_PASSWORD y SEED_COMPANY_ADMIN_PASSWORD en backend/.env'
      )
    }

    await ensureUser(
      'admin@local.test',
      { fullName: 'Super Admin', password: superPassword, role: 'superadmin', companyId: null },
      { resetPassword: true }
    )
    const bbb = await ensureBbbCompany()
    await ensureUser(
      'admin@bbbqualitypainting.test',
      { fullName: 'BBB Admin', password: adminPassword, role: 'company_admin', companyId: bbb.id },
      { resetPassword: true }
    )
  }
}
