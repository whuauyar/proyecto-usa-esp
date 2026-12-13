import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'users'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      // Nulo solo para el superadmin (no pertenece a ninguna empresa)
      table
        .integer('company_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('companies')
        .onDelete('CASCADE')
      table.string('full_name').notNullable()
      table.string('email', 254).notNullable().unique()
      table.string('password').notNullable()
      table.enum('role', ['superadmin', 'company_admin']).notNullable().defaultTo('company_admin')
      table.enum('locale', ['es', 'en']).notNullable().defaultTo('es')
      table.boolean('is_active').notNullable().defaultTo(true)

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.index(['company_id'])
    })

    // Regla de integridad: solo el superadmin puede no tener empresa
    this.schema.raw(`
      ALTER TABLE users ADD CONSTRAINT users_company_required
      CHECK (role = 'superadmin' OR company_id IS NOT NULL)
    `)
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
