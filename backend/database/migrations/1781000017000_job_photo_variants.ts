import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * job_photos.has_variants: la foto ya tiene sus versiones reducidas (WebP 640 y 1920 px).
 * Las fotos existentes quedan en false hasta correr `node ace images:generate-variants`.
 */
export default class extends BaseSchema {
  protected tableName = 'job_photos'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.boolean('has_variants').notNullable().defaultTo(false)
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('has_variants')
    })
  }
}
