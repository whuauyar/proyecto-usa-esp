import { BaseSchema } from '@adonisjs/lucid/schema'

/** Descripción de cada foto Antes/Después de un contrato o recibo (sale en el PDF) */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('document_photos', (table) => {
      table.string('caption', 500).nullable()
    })
  }

  async down() {
    this.schema.alterTable('document_photos', (table) => {
      table.dropColumn('caption')
    })
  }
}
