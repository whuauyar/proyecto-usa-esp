import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Textos configurables por empresa para sus documentos ("Statements"):
 * términos, notas, pie de página, condiciones de pago, garantía...
 * Un registro por empresa + tipo de documento + clave + idioma.
 */
export default class extends BaseSchema {
  protected tableName = 'company_document_texts'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table
        .integer('company_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('companies')
        .onDelete('CASCADE')
      table.enum('document_type', ['invoice', 'pre_contract', 'contract']).notNullable()
      table
        .enum('key', ['terms', 'notes', 'footer', 'payment_terms', 'warranty', 'header_note'])
        .notNullable()
      table.enum('locale', ['es', 'en']).notNullable()
      table.text('content').notNullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.unique(['company_id', 'document_type', 'key', 'locale'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
