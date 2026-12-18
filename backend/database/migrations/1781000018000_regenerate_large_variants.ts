import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * La variante grande pasa a caber en 1920×1280 (antes solo 1920 de ancho), para que las
 * fotos verticales no pesen casi lo mismo que el original. Se marcan todas para rehacerlas:
 * el arranque de producción corre `images:generate-variants`, que las regenera.
 */
export default class extends BaseSchema {
  async up() {
    this.defer(async (db) => {
      await db.from('job_photos').where('has_variants', true).update({ has_variants: false })
    })
  }

  async down() {}
}
