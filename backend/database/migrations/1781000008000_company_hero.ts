import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Cabecera (hero) de la página pública: fondo con imagen o video, media
 * destacada (imagen, video o enlace de YouTube/Vimeo) y fondo de la caja del logo.
 */
export default class extends BaseSchema {
  protected tableName = 'companies'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.enum('hero_bg_type', ['none', 'image', 'video']).notNullable().defaultTo('none')
      table.string('hero_bg_image_path').nullable()
      table
        .integer('hero_bg_photo_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('job_photos')
        .onDelete('SET NULL')
      table.string('hero_bg_video_path').nullable()
      table.smallint('hero_overlay').notNullable().defaultTo(45)

      table.enum('hero_media_type', ['none', 'image', 'video', 'embed']).notNullable().defaultTo('none')
      table.string('hero_media_image_path').nullable()
      table
        .integer('hero_media_photo_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('job_photos')
        .onDelete('SET NULL')
      table.string('hero_media_video_path').nullable()
      table.string('hero_media_embed_url', 300).nullable()

      table.enum('logo_background', ['white', 'transparent', 'dark']).notNullable().defaultTo('white')
    })
    this.schema.raw(
      'ALTER TABLE companies ADD CONSTRAINT companies_hero_overlay_check CHECK (hero_overlay BETWEEN 0 AND 80)'
    )
  }

  async down() {
    this.schema.raw('ALTER TABLE companies DROP CONSTRAINT IF EXISTS companies_hero_overlay_check')
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumns(
        'hero_bg_type',
        'hero_bg_image_path',
        'hero_bg_photo_id',
        'hero_bg_video_path',
        'hero_overlay',
        'hero_media_type',
        'hero_media_image_path',
        'hero_media_photo_id',
        'hero_media_video_path',
        'hero_media_embed_url',
        'logo_background'
      )
    })
  }
}
