import { BaseCommand, args, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { importEstimatesFolder } from '#services/estimate_importer'

/**
 * Importa los presupuestos en Excel de una carpeta como UNA obra.
 *
 *   node ace import:estimates ../../invoice/cliente1 --company=bbb-quality-painting --dry-run
 *   node ace import:estimates ../../invoice/cliente1 --company=bbb-quality-painting \
 *     --job="Sweetbriar Apartments – Interior"
 *
 * Los archivos solo se leen (no se modifican ni se ejecutan macros).
 */
export default class ImportEstimates extends BaseCommand {
  static commandName = 'import:estimates'
  static aliases = ['import:statements']
  static description =
    'Importa presupuestos (Billing Statement de Excel) de una carpeta como una obra'
  static options: CommandOptions = { startApp: true }

  @args.string({ description: 'Carpeta con los archivos .xlsx' })
  declare folder: string

  @flags.string({ description: 'Slug de la empresa', required: true })
  declare company: string

  @flags.boolean({ description: 'Solo muestra lo que haría, sin escribir en la base' })
  declare dryRun: boolean

  @flags.string({ description: 'Nombre de la obra (por defecto: obra del Excel – tipo)' })
  declare job?: string

  @flags.boolean({
    description: 'Crea además un invoice emitido por presupuesto (misma fecha y total)',
  })
  declare createInvoices: boolean

  async run() {
    try {
      const report = await importEstimatesFolder({
        folder: this.folder,
        companySlug: this.company,
        dryRun: this.dryRun,
        jobName: this.job,
        createInvoices: this.createInvoices,
      })

      this.logger.info(
        `${report.dryRun ? '[dry-run] ' : ''}${report.company} · cliente "${report.customer}" · obra "${report.job}"`
      )
      const table = this.ui.table()
      table.head(['Archivo', 'N.º', 'Fecha', 'Líneas', 'Total', 'Acción'])
      for (const row of report.rows) {
        table.row([
          row.file,
          String(row.number),
          row.date,
          String(row.lines),
          row.total.toFixed(2),
          row.action === 'create' ? 'crear' : `omitir (${row.reason})`,
        ])
      }
      table.render()
      this.logger.info(
        `Total de la carpeta: ${report.total.toFixed(2)} · a crear: ${report.created} · omitidos: ${report.skipped}` +
          (report.invoicesCreated ? ` · invoices creados: ${report.invoicesCreated}` : '')
      )
    } catch (error) {
      this.logger.error((error as Error).message)
      this.exitCode = 1
    }
  }
}
