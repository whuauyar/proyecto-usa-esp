import { BaseSchema } from '@adonisjs/lucid/schema'
import encryption from '@adonisjs/core/services/encryption'
import env from '#start/env'

/**
 * Cuenta de correo (SMTP) de cada empresa. La contraseña se guarda cifrada con APP_KEY.
 *
 * Hasta ahora había una sola cuenta para todos, en las variables SMTP_* del servidor: se copia a
 * la empresa que la venía usando para que sus envíos sigan sin interrupción. Si hay varias
 * empresas, solo a BBB (la dueña de esa cuenta): las demás no deben enviar desde un correo ajeno.
 */
export default class extends BaseSchema {
  protected tableName = 'company_mail_settings'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .integer('company_id')
        .unsigned()
        .notNullable()
        .unique()
        .references('id')
        .inTable('companies')
        .onDelete('CASCADE')
      table.string('host', 255).notNullable()
      table.integer('port').notNullable()
      table.string('username', 254).notNullable()
      table.text('password_encrypted').notNullable()
      table.string('from_address', 254).notNullable()
      table.string('from_name', 150).nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })

    this.defer(async (db) => {
      const host = env.get('SMTP_HOST')
      const username = env.get('SMTP_USER')
      const password = env.get('SMTP_PASSWORD')
      const from = env.get('MAIL_FROM_ADDRESS') ?? username
      if (!host || !username || !password || !from?.includes('@')) return
      const companies = await db.from('companies').select('id', 'slug')
      const owner =
        companies.length === 1
          ? companies[0]
          : companies.find((company) => company.slug === 'bbb-quality-painting')
      if (!owner) return
      await db.table(this.tableName).insert({
        company_id: owner.id,
        host,
        port: env.get('SMTP_PORT') ?? 587,
        username,
        password_encrypted: encryption.encrypt(password),
        from_address: from,
        created_at: new Date(),
      })
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
