import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * El logo pasa a ser un archivo subido (ruta dentro del disco de Drive).
 * logo_url guardaba URLs externas: se conserva su valor en logo_path solo si
 * ya era una ruta interna (companies/...); el resto se descarta.
 */
export default class extends BaseSchema {
  protected tableName = 'companies'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('logo_path', 500).nullable()
    })
    this.defer(async (db) => {
      await db
        .from(this.tableName)
        .whereLike('logo_url', 'companies/%')
        .update({ logo_path: db.raw('logo_url') })
    })
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('logo_url')
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('logo_url', 500).nullable()
    })
    this.defer(async (db) => {
      await db.from(this.tableName).update({ logo_url: db.raw('logo_path') })
    })
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('logo_path')
    })
  }
}
