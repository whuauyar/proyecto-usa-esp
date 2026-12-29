import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Buscadores (Google, Bing…): zona donde trabaja la empresa y presentación en es/en.
 * Se muestran en la página pública y forman el título y la descripción de los resultados.
 */
export default class extends BaseSchema {
  protected tableName = 'companies'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('service_area', 160).nullable()
      table.text('about_es').nullable()
      table.text('about_en').nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('about_en')
      table.dropColumn('about_es')
      table.dropColumn('service_area')
    })
  }
}
