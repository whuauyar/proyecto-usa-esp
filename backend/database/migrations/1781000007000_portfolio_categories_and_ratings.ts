import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Portafolio público: categorías de trabajos y calificaciones (estrellas) por obra.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('portfolio_categories', (table) => {
      table.increments('id').notNullable()
      table
        .integer('company_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('companies')
        .onDelete('CASCADE')
      table.string('name_es', 80).notNullable()
      table.string('name_en', 80).notNullable()
      table.string('slug', 80).notNullable()
      table.integer('position').notNullable().defaultTo(0)
      table.boolean('is_active').notNullable().defaultTo(true)
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.unique(['company_id', 'slug'])
    })

    this.schema.alterTable('jobs', (table) => {
      table
        .integer('category_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('portfolio_categories')
        .onDelete('SET NULL')
    })

    // Categoría propia de la foto (opcional); si es nula manda la de la obra
    this.schema.alterTable('job_photos', (table) => {
      table
        .integer('category_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('portfolio_categories')
        .onDelete('SET NULL')
    })

    this.schema.alterTable('companies', (table) => {
      table.boolean('auto_approve_ratings').notNullable().defaultTo(false)
    })

    this.schema.createTable('ratings', (table) => {
      table.increments('id').notNullable()
      table
        .integer('company_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('companies')
        .onDelete('CASCADE')
      table.integer('job_id').unsigned().notNullable().references('id').inTable('jobs').onDelete('CASCADE')
      table.smallint('stars').notNullable()
      table.string('comment', 500).nullable()
      table.string('author_name', 80).nullable()
      table.string('ip_hash', 64).notNullable()
      table.string('user_agent_hash', 64).nullable()
      table.enum('status', ['pending', 'approved', 'hidden']).notNullable().defaultTo('pending')
      table.string('moderation_reason', 300).nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      // Una calificación por obra y por visitante (IP)
      table.unique(['job_id', 'ip_hash'])
      table.index(['company_id', 'status'])
    })
    this.schema.raw('ALTER TABLE ratings ADD CONSTRAINT ratings_stars_check CHECK (stars BETWEEN 1 AND 5)')
  }

  async down() {
    this.schema.dropTable('ratings')
    this.schema.alterTable('companies', (table) => table.dropColumn('auto_approve_ratings'))
    this.schema.alterTable('job_photos', (table) => table.dropColumn('category_id'))
    this.schema.alterTable('jobs', (table) => table.dropColumn('category_id'))
    this.schema.dropTable('portfolio_categories')
  }
}
