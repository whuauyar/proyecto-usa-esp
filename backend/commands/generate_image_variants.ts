import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import JobPhoto from '#models/job_photo'
import { generateVariants } from '#services/image_variants'

const kb = (bytes: number) => `${Math.round(bytes / 1024)} KB`

/**
 * Genera las versiones reducidas (WebP 640 y 1920 px) de las fotos de trabajos que
 * aún no las tienen. Idempotente: las que ya tienen variantes se omiten (salvo --force).
 *
 *   node ace images:generate-variants
 *   node ace images:generate-variants --company=bbb-quality-painting --force
 */
export default class GenerateImageVariants extends BaseCommand {
  static commandName = 'images:generate-variants'
  static description = 'Genera las versiones reducidas (WebP) de las fotos de trabajos'
  static options: CommandOptions = { startApp: true }

  @flags.string({ description: 'Solo las fotos de esta empresa (slug)' })
  declare company?: string

  @flags.boolean({ description: 'Rehace también las que ya tienen variantes' })
  declare force: boolean

  async run() {
    const query = JobPhoto.query().orderBy('id')
    if (!this.force) query.where('has_variants', false)
    if (this.company) {
      query.whereIn('company_id', (q) =>
        q.from('companies').select('id').where('slug', this.company!)
      )
    }
    const photos = await query

    let done = 0
    let failed = 0
    const totals = { original: 0, sm: 0, lg: 0 }
    for (const photo of photos) {
      try {
        const sizes = await generateVariants(photo.path)
        photo.hasVariants = true
        await photo.save()
        totals.original += sizes.original
        totals.sm += sizes.sm
        totals.lg += sizes.lg
        done++
      } catch (error) {
        failed++
        this.logger.warning(`Foto ${photo.id} (${photo.path}): ${(error as Error).message}`)
      }
    }

    this.logger.info(
      `${done} fotos procesadas, ${failed} con error, de ${photos.length} pendientes`
    )
    if (done) {
      this.logger.info(
        `Peso medio: original ${kb(totals.original / done)} · grande (1920) ${kb(totals.lg / done)} · miniatura (640) ${kb(totals.sm / done)}`
      )
    }
    if (failed) this.exitCode = 1
  }
}
