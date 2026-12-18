import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Fotos del portafolio sin obra: se suben eligiendo solo la categoría.
 * job_photos.job_id pasa a ser opcional.
 */
export default class extends BaseSchema {
  protected tableName = 'job_photos'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.integer('job_id').unsigned().nullable().alter()
    })
  }

  async down() {
    // Solo se puede volver atrás si no quedan fotos sin obra
    this.schema.alterTable(this.tableName, (table) => {
      table.integer('job_id').unsigned().notNullable().alter()
    })
  }
}
