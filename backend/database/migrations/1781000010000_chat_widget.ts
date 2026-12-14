import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Panel de mensajes de la página pública:
 * - contact_requests.subject y source (quote_form | chat_widget) para saber de dónde llegó
 * - saludo del panel por empresa en es/en (null = texto por defecto)
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('contact_requests', (table) => {
      table.string('subject', 200).nullable()
      table.enum('source', ['quote_form', 'chat_widget']).notNullable().defaultTo('quote_form')
      table.index(['company_id', 'source'])
    })
    this.schema.alterTable('companies', (table) => {
      table.string('chat_greeting_es', 500).nullable()
      table.string('chat_greeting_en', 500).nullable()
    })
  }

  async down() {
    this.schema.alterTable('companies', (table) => {
      table.dropColumn('chat_greeting_en')
      table.dropColumn('chat_greeting_es')
    })
    this.schema.alterTable('contact_requests', (table) => {
      table.dropIndex(['company_id', 'source'])
      table.dropColumn('source')
      table.dropColumn('subject')
    })
  }
}
