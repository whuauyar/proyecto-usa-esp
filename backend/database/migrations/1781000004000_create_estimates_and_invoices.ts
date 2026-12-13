import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Presupuestos (estimates, los "Billing Statement" de Excel) e invoices.
 * Un invoice se genera desde un presupuesto aprobado y copia sus líneas.
 */
export default class extends BaseSchema {
  private lineColumns(table: any) {
    table.integer('position').notNullable().defaultTo(0)
    table.date('line_date').nullable()
    table.string('unit_label', 100).nullable() // APT#13, Bldg #16
    table.text('description').nullable()
    table.decimal('men', 6, 2).nullable()
    table.decimal('hours', 8, 2).nullable()
    table.decimal('amount', 12, 2).notNullable().defaultTo(0)
    table.string('cost_code', 50).nullable()
    table.boolean('is_section_header').notNullable().defaultTo(false)
  }

  async up() {
    this.schema.createTable('estimates', (table) => {
      table.increments('id').notNullable()
      table
        .integer('company_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('companies')
        .onDelete('CASCADE')
      table
        .integer('customer_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('customers')
        .onDelete('RESTRICT')
      table
        .integer('job_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('jobs')
        .onDelete('RESTRICT')
      table.integer('number').notNullable()
      table.date('issue_date').notNullable()
      table.date('valid_until').nullable()
      table
        .enum('status', ['draft', 'sent', 'approved', 'rejected', 'invoiced'])
        .notNullable()
        .defaultTo('draft')
      table.decimal('subtotal', 12, 2).notNullable().defaultTo(0)
      table.decimal('total', 12, 2).notNullable().defaultTo(0)
      table.text('terms_text').nullable()
      table.text('reminder_text').nullable()
      table.text('notes').nullable()
      table.string('source_file', 255).nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['company_id', 'job_id', 'number'])
      table.index(['company_id', 'status'])
    })

    this.schema.createTable('estimate_lines', (table) => {
      table.increments('id').notNullable()
      table
        .integer('estimate_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('estimates')
        .onDelete('CASCADE')
      this.lineColumns(table)
      table.index(['estimate_id', 'position'])
    })

    this.schema.createTable('invoices', (table) => {
      table.increments('id').notNullable()
      table
        .integer('company_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('companies')
        .onDelete('CASCADE')
      table
        .integer('customer_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('customers')
        .onDelete('RESTRICT')
      table
        .integer('job_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('jobs')
        .onDelete('RESTRICT')
      table
        .integer('estimate_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('estimates')
        .onDelete('SET NULL')
      table.integer('number').notNullable()
      table.date('issue_date').notNullable()
      table.date('due_date').nullable()
      table.enum('status', ['draft', 'issued', 'paid', 'void']).notNullable().defaultTo('draft')
      table.timestamp('paid_at').nullable()
      table.decimal('subtotal', 12, 2).notNullable().defaultTo(0)
      table.decimal('total', 12, 2).notNullable().defaultTo(0)
      table.text('terms_text').nullable()
      table.text('reminder_text').nullable()
      table.text('notes').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['company_id', 'number'])
      table.index(['company_id', 'status'])
      table.index(['estimate_id'])
    })

    this.schema.createTable('invoice_lines', (table) => {
      table.increments('id').notNullable()
      table
        .integer('invoice_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('invoices')
        .onDelete('CASCADE')
      this.lineColumns(table)
      table.index(['invoice_id', 'position'])
    })
  }

  async down() {
    this.schema.dropTable('invoice_lines')
    this.schema.dropTable('invoices')
    this.schema.dropTable('estimate_lines')
    this.schema.dropTable('estimates')
  }
}
