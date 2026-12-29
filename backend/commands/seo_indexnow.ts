import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { submitIndexNow } from '#services/seo'

/**
 * node ace seo:indexnow → avisa a Bing y demás buscadores con IndexNow de las páginas públicas.
 * Lo lanza el arranque en producción; si falla, solo lo deja en el log.
 */
export default class SeoIndexnow extends BaseCommand {
  static commandName = 'seo:indexnow'
  static description = 'Avisa a los buscadores con IndexNow de las páginas públicas'
  static options: CommandOptions = { startApp: true }

  async run() {
    try {
      const { status, urls } = await submitIndexNow()
      if (status === null) this.logger.info('seo:indexnow omitido: sin URL https o sin empresas')
      else if (status < 300) this.logger.info(`seo:indexnow ${status}: ${urls.join(', ')}`)
      else this.logger.warning(`seo:indexnow rechazado (${status}): ${urls.join(', ')}`)
    } catch (error: any) {
      this.logger.warning(`seo:indexnow falló: ${error.message}`)
    }
  }
}
