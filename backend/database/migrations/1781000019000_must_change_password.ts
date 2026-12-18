import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Clave temporal: el usuario que entra con una clave temporal (enviada por correo al
 * pedir "Olvidé mi contraseña", o puesta por el superadmin) debe elegir la definitiva
 * antes de usar la aplicación.
 */
export default class extends BaseSchema {
  protected tableName = 'users'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.boolean('must_change_password').notNullable().defaultTo(false)
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('must_change_password')
    })
  }
}
