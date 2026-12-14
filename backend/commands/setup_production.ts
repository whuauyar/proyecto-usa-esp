import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import env from '#start/env'
import { ensureBbbCompany, ensureUser } from '#database/data/bbb'

/**
 * Puesta en marcha de producción (idempotente):
 *
 *   node ace setup:production
 *
 * Crea, si faltan, el superadmin (SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD), la empresa BBB con su
 * ficha, textos de documentos y categorías, y su admin (BBB_ADMIN_EMAIL / BBB_ADMIN_PASSWORD).
 * Falla si falta alguna variable. Las contraseñas solo se usan al crear las cuentas; con
 * --reset-passwords se vuelven a aplicar a las cuentas existentes.
 */
export default class SetupProduction extends BaseCommand {
  static commandName = 'setup:production'
  static description = 'Crea el superadmin y la empresa BBB con su admin (idempotente)'
  static options: CommandOptions = { startApp: true }

  @flags.boolean({
    description: 'Vuelve a aplicar las contraseñas de las variables a las cuentas existentes',
  })
  declare resetPasswords: boolean

  @flags.boolean({
    description: 'Si no hay ninguna de las variables, termina sin hacer nada (lo usa el arranque)',
  })
  declare ifConfigured: boolean

  async run() {
    const required = [
      'SUPERADMIN_EMAIL',
      'SUPERADMIN_PASSWORD',
      'BBB_ADMIN_EMAIL',
      'BBB_ADMIN_PASSWORD',
    ] as const
    const missing = required.filter((key) => !env.get(key))
    if (this.ifConfigured && missing.length === required.length) {
      this.logger.info('setup:production omitido: no hay variables SUPERADMIN_* ni BBB_ADMIN_*')
      return
    }
    if (missing.length) {
      this.logger.error(`Faltan variables de entorno: ${missing.join(', ')}`)
      this.exitCode = 1
      return
    }
    for (const key of ['SUPERADMIN_PASSWORD', 'BBB_ADMIN_PASSWORD'] as const) {
      const value = env.get(key)!
      if (value.length < 10 || /temp|cambia-esto|password/i.test(value)) {
        this.logger.error(
          `${key} es demasiado débil: usa al menos 10 caracteres y no una contraseña de ejemplo`
        )
        this.exitCode = 1
        return
      }
    }

    const opts = { resetPassword: this.resetPasswords }
    const superadmin = await ensureUser(
      env.get('SUPERADMIN_EMAIL')!,
      {
        fullName: 'Super Admin',
        password: env.get('SUPERADMIN_PASSWORD')!,
        role: 'superadmin',
        companyId: null,
      },
      opts
    )
    const bbb = await ensureBbbCompany()
    const admin = await ensureUser(
      env.get('BBB_ADMIN_EMAIL')!,
      {
        fullName: 'BBB Admin',
        password: env.get('BBB_ADMIN_PASSWORD')!,
        role: 'company_admin',
        companyId: bbb.id,
      },
      opts
    )
    if (!admin.created && admin.user.companyId !== bbb.id) {
      this.logger.error(
        `${admin.user.email} ya existe y no pertenece a BBB: revisa BBB_ADMIN_EMAIL`
      )
      this.exitCode = 1
      return
    }

    const state = (r: { created: boolean }) =>
      r.created ? 'creado' : this.resetPasswords ? 'contraseña actualizada' : 'ya existía'
    this.logger.success(`Superadmin ${superadmin.user.email}: ${state(superadmin)}`)
    this.logger.success(`Empresa ${bbb.name} (/c/${bbb.slug}) lista`)
    this.logger.success(`Admin de BBB ${admin.user.email}: ${state(admin)}`)
  }
}
