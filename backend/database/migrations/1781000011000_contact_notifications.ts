import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Avisos de contacto por correo:
 * - companies.notification_email admite hasta 3 correos separados por coma
 * - companies.timezone para mostrar la fecha del aviso en hora de la empresa
 * - contact_requests.notified_at / notify_error: resultado del envío del aviso
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('companies', (table) => {
      table.string('notification_email', 800).nullable().alter()
      table.string('timezone', 64).notNullable().defaultTo('America/New_York')
    })
    this.schema.alterTable('contact_requests', (table) => {
      table.timestamp('notified_at', { useTz: true }).nullable()
      table.string('notify_error', 500).nullable()
    })
  }

  async down() {
    this.schema.alterTable('contact_requests', (table) => {
      table.dropColumn('notify_error')
      table.dropColumn('notified_at')
    })
    this.schema.alterTable('companies', (table) => {
      table.dropColumn('timezone')
      table.string('notification_email', 254).nullable().alter()
    })
  }
}
