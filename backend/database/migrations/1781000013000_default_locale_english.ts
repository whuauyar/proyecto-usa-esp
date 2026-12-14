import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Inglés por defecto: solo cambia el DEFAULT de las columnas de idioma.
 * Las filas que ya existen conservan su valor.
 */
export default class extends BaseSchema {
  async up() {
    this.defer(async (db) => {
      await db.rawQuery(`ALTER TABLE companies ALTER COLUMN default_locale SET DEFAULT 'en'`)
      await db.rawQuery(`ALTER TABLE users ALTER COLUMN locale SET DEFAULT 'en'`)
    })
  }

  async down() {
    this.defer(async (db) => {
      await db.rawQuery(`ALTER TABLE users ALTER COLUMN locale SET DEFAULT 'es'`)
      await db.rawQuery(`ALTER TABLE companies ALTER COLUMN default_locale SET DEFAULT 'es'`)
    })
  }
}
