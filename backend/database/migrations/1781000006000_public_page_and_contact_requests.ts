import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Paso 4: página pública de la empresa.
 * - companies.notification_email: a dónde llegan los avisos de nuevos contactos
 * - jobs.customer_id opcional: obras internas como "Portafolio general"
 * - job_photos.source_name: nombre del archivo importado (importación idempotente)
 * - contact_requests: contactos (leads) del formulario público
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('companies', (table) => {
      table.string('notification_email', 254).nullable()
    })

    this.schema.alterTable('jobs', (table) => {
      table.integer('customer_id').unsigned().nullable().alter()
    })

    this.schema.alterTable('job_photos', (table) => {
      table.string('source_name', 255).nullable()
      table.index(['company_id', 'source_name'])
    })

    this.schema.createTable('contact_requests', (table) => {
      table.increments('id').notNullable()
      table
        .integer('company_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('companies')
        .onDelete('CASCADE')
      table.string('name', 150).notNullable()
      table.string('email', 254).notNullable()
      table.string('phone', 30).nullable()
      table.text('message').notNullable()
      table.string('interest', 200).nullable()
      table.string('locale', 5).notNullable().defaultTo('en')
      table.string('ip_hash', 64).nullable()
      table.enum('status', ['new', 'contacted', 'closed']).notNullable().defaultTo('new')
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['company_id', 'status'])
    })
  }

  async down() {
    this.schema.dropTable('contact_requests')
    this.schema.alterTable('job_photos', (table) => {
      table.dropIndex(['company_id', 'source_name'])
      table.dropColumn('source_name')
    })
    this.schema.alterTable('jobs', (table) => {
      table.integer('customer_id').unsigned().notNullable().alter()
    })
    this.schema.alterTable('companies', (table) => {
      table.dropColumn('notification_email')
    })
  }
}
