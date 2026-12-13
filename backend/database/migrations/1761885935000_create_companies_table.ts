import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Empresas (tenants). Toda tabla de negocio futura debe llevar company_id
 * apuntando a esta tabla.
 */
export default class extends BaseSchema {
  protected tableName = 'companies'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table.string('name', 150).notNullable()
      table.string('slug', 100).notNullable().unique()
      table.string('legal_name', 200).nullable()
      table.string('logo_url', 500).nullable()
      table.string('primary_color', 7).notNullable().defaultTo('#1F5C99')
      table.string('secondary_color', 7).nullable()
      table.string('whatsapp_number', 30).nullable()
      table.string('email', 254).nullable()
      table.string('phone', 30).nullable()
      table.string('address', 300).nullable()
      table.string('license_info', 300).nullable()
      table.string('insurance_info', 300).nullable()
      table.string('industry', 100).nullable()
      table.enum('default_locale', ['es', 'en']).notNullable().defaultTo('es')
      table.boolean('is_active').notNullable().defaultTo(true)

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
