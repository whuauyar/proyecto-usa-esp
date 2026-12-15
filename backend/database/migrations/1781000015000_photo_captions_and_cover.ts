import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Gestión de fotos:
 * - job_photos.caption_es: pie en español (caption queda como el pie en inglés)
 * - jobs.cover_photo_id: portada de la obra (si se borra la foto, queda sin portada)
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('job_photos', (table) => {
      table.string('caption_es', 300).nullable()
    })
    this.schema.alterTable('jobs', (table) => {
      table
        .integer('cover_photo_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('job_photos')
        .onDelete('SET NULL')
    })
  }

  async down() {
    this.schema.alterTable('jobs', (table) => {
      table.dropForeign(['cover_photo_id'])
      table.dropColumn('cover_photo_id')
    })
    this.schema.alterTable('job_photos', (table) => {
      table.dropColumn('caption_es')
    })
  }
}
