import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Recibos:
 * - details: descripción larga del trabajo o del pago (además del concepto)
 * - edited_after_signing_at: el recibo se cambió después de tener las dos firmas
 * - receipt_edits: historial de esos cambios (quién, cuándo, valor anterior y nuevo)
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('receipts', (table) => {
      table.text('details').nullable()
      table.timestamp('edited_after_signing_at', { useTz: true }).nullable()
    })
    this.schema.createTable('receipt_edits', (table) => {
      table.increments('id')
      table
        .integer('receipt_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('receipts')
        .onDelete('CASCADE')
      table
        .integer('user_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table.string('user_name', 200).nullable()
      table.jsonb('changes').notNullable()
      table.timestamp('created_at', { useTz: true })
      table.index(['receipt_id', 'created_at'])
    })
  }

  async down() {
    this.schema.dropTable('receipt_edits')
    this.schema.alterTable('receipts', (table) => {
      table.dropColumn('details')
      table.dropColumn('edited_after_signing_at')
    })
  }
}
