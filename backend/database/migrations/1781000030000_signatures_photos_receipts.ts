import { BaseSchema } from '@adonisjs/lucid/schema'

const SIGNATURE_COLUMNS = (table: any) => {
  // Firma dibujada en pantalla (PNG en data URL), nombre de quien firma y cuándo
  table.text('client_signature').nullable()
  table.string('client_signer_name', 200).nullable()
  table.timestamp('client_signed_at', { useTz: true }).nullable()
  table.text('contractor_signature').nullable()
  table.string('contractor_signer_name', 200).nullable()
  table.timestamp('contractor_signed_at', { useTz: true }).nullable()
}

/**
 * Firmas en pantalla y fotos Antes/Después:
 * - users.signature: firma guardada del contratista ("Mi cuenta")
 * - contracts: firma del cliente/propietario y del contratista
 * - receipts: recibos simples (monto, concepto, forma de pago) con las mismas firmas
 * - document_photos: fotos Antes/Después de un contrato o de un recibo
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('users', (table) => {
      table.text('signature').nullable()
    })

    this.schema.alterTable('contracts', (table) => {
      SIGNATURE_COLUMNS(table)
    })

    this.schema.createTable('receipts', (table) => {
      table.increments('id')
      table
        .integer('company_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('companies')
        .onDelete('CASCADE')
      table.integer('number').notNullable()
      table
        .integer('customer_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('customers')
        .onDelete('SET NULL')
      table
        .integer('job_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('jobs')
        .onDelete('SET NULL')
      table
        .integer('contract_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('contracts')
        .onDelete('SET NULL')
      table.date('receipt_date').notNullable()
      table.string('client_name', 200).nullable()
      table.string('client_address', 300).nullable()
      table.text('description').nullable()
      table.decimal('amount', 12, 2).notNullable()
      table
        .enum('payment_method', ['cash', 'check', 'card', 'transfer', 'zelle', 'other'])
        .nullable()
      table.string('payment_reference', 100).nullable()
      table.text('notes').nullable()
      table.enum('locale', ['es', 'en']).notNullable().defaultTo('en')
      table.enum('status', ['draft', 'signed', 'void']).notNullable().defaultTo('draft')
      table.text('void_reason').nullable()
      table.timestamp('voided_at', { useTz: true }).nullable()
      SIGNATURE_COLUMNS(table)
      table.timestamp('created_at', { useTz: true })
      table.timestamp('updated_at', { useTz: true })

      table.unique(['company_id', 'number'])
      table.index(['company_id', 'receipt_date'])
    })

    this.schema.createTable('document_photos', (table) => {
      table.increments('id')
      table
        .integer('company_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('companies')
        .onDelete('CASCADE')
      table
        .integer('contract_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('contracts')
        .onDelete('CASCADE')
      table
        .integer('receipt_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('receipts')
        .onDelete('CASCADE')
      table.enum('stage', ['before', 'after']).notNullable()
      table.string('path', 500).notNullable()
      table.boolean('has_variants').notNullable().defaultTo(false)
      table.integer('position').notNullable().defaultTo(0)
      table.timestamp('created_at', { useTz: true })
      table.timestamp('updated_at', { useTz: true })
      table.index(['contract_id', 'stage', 'position'])
      table.index(['receipt_id', 'stage', 'position'])
    })
    this.schema.raw(
      'ALTER TABLE document_photos ADD CONSTRAINT document_photos_one_owner CHECK ((contract_id IS NULL) <> (receipt_id IS NULL))'
    )
  }

  async down() {
    this.schema.dropTable('document_photos')
    this.schema.dropTable('receipts')
    this.schema.alterTable('contracts', (table) => {
      for (const c of [
        'client_signature',
        'client_signer_name',
        'client_signed_at',
        'contractor_signature',
        'contractor_signer_name',
        'contractor_signed_at',
      ]) {
        table.dropColumn(c)
      }
    })
    this.schema.alterTable('users', (table) => {
      table.dropColumn('signature')
    })
  }
}
