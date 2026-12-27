import { BaseSchema } from '@adonisjs/lucid/schema'

/** Proveedor elegido en la pantalla ("Otro" también sirve con smtp.gmail.com); null = según el servidor */
export default class extends BaseSchema {
  protected tableName = 'company_mail_settings'

  async up() {
    this.schema.alterTable(this.tableName, (table) => table.string('provider', 20).nullable())
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => table.dropColumn('provider'))
  }
}
