import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Clientes, obras (jobs) y fotos de obra. Todo lleva company_id.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('customers', (table) => {
      table.increments('id').notNullable()
      table
        .integer('company_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('companies')
        .onDelete('CASCADE')
      table.string('name', 200).notNullable()
      table.string('address', 300).nullable()
      table.string('city_state_zip', 200).nullable()
      table.string('external_code', 50).nullable()
      table.string('email', 254).nullable()
      table.string('phone', 30).nullable()
      table.text('notes').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['company_id', 'name'])
    })

    this.schema.createTable('jobs', (table) => {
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
      table.string('name', 200).notNullable()
      table.string('address', 300).nullable()
      table.enum('work_type', ['interior', 'exterior', 'other']).notNullable().defaultTo('other')
      table.enum('status', ['active', 'on_hold', 'completed']).notNullable().defaultTo('active')
      table.text('description').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['company_id', 'customer_id'])
    })

    this.schema.createTable('job_photos', (table) => {
      table.increments('id').notNullable()
      table
        .integer('company_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('companies')
        .onDelete('CASCADE')
      table
        .integer('job_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('jobs')
        .onDelete('CASCADE')
      table.string('path', 500).notNullable()
      table.string('caption', 300).nullable()
      // Para el futuro portafolio público de la empresa
      table.boolean('is_public').notNullable().defaultTo(false)
      table.integer('position').notNullable().defaultTo(0)
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['company_id', 'job_id'])
    })
  }

  async down() {
    this.schema.dropTable('job_photos')
    this.schema.dropTable('jobs')
    this.schema.dropTable('customers')
  }
}
