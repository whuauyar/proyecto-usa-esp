import { BaseCommand, args, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { importPhotosFolder, PORTFOLIO_JOB_NAME } from '#services/photo_importer'

/**
 * Importa fotos de trabajos como fotos PÚBLICAS (portafolio) de una obra.
 *
 *   node ace import:photos ../../img --company=bbb-quality-painting --dry-run
 *   node ace import:photos ../../img --company=bbb-quality-painting            (obra "Portafolio general")
 *   node ace import:photos ../../img --company=bbb-quality-painting --job=3
 *
 * Idempotente (omite las ya importadas por nombre de archivo). Solo lee la carpeta.
 */
export default class ImportPhotos extends BaseCommand {
  static commandName = 'import:photos'
  static description =
    'Importa fotos de trabajos (JPG/PNG/WEBP) como portafolio público de una obra'
  static options: CommandOptions = { startApp: true }

  @args.string({ description: 'Carpeta con las fotos' })
  declare folder: string

  @flags.string({ description: 'Slug de la empresa', required: true })
  declare company: string

  @flags.number({
    description: `Id de la obra (por defecto: "${PORTFOLIO_JOB_NAME}", se crea si falta)`,
  })
  declare job?: number

  @flags.boolean({ description: 'Solo muestra lo que haría' })
  declare dryRun: boolean

  async run() {
    try {
      const report = await importPhotosFolder({
        folder: this.folder,
        companySlug: this.company,
        jobId: this.job,
        dryRun: this.dryRun,
      })
      const created = report.rows.filter((r) => r.action === 'create').length
      const skipped = report.rows.filter((r) => r.action === 'skip')
      this.logger.info(
        `${report.dryRun ? '[dry-run] ' : ''}${report.company} · obra "${report.job}" · ${created} nuevas · ${skipped.length} omitidas`
      )
      for (const row of skipped) this.logger.warning(`${row.file}: ${row.reason}`)
    } catch (error) {
      this.logger.error((error as Error).message)
      this.exitCode = 1
    }
  }
}
