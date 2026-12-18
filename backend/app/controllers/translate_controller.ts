import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'
import { translateValidator } from '#validators/translate'
import { translateLimiter } from '#start/limiter'
import {
  translate,
  TranslationFailedError,
  TranslationNotConfiguredError,
  TranslationQuotaError,
} from '#services/translation_service'
import { requestLocale, t } from '#i18n/index'

/**
 * Botón «EN⇄ES» de los formularios: traduce un texto libre entre español e inglés.
 * Los errores del proveedor se responden aquí (503/502/429) con el formato
 * { errors: [{ code, message }] }, sin romper el formulario.
 */
export default class TranslateController {
  async translate(ctx: HttpContext) {
    const { text, target } = await ctx.request.validateUsing(translateValidator)
    const user = ctx.auth.getUserOrFail()
    await translateLimiter().consume(`translate:user:${user.id}`)

    const locale = requestLocale(ctx)
    try {
      // El bodyparser recorta los bordes del texto; el frontend los vuelve a poner
      const result = await translate(text, target)
      return { data: result }
    } catch (error) {
      if (error instanceof TranslationNotConfiguredError) {
        return ctx.response.status(503).send({
          errors: [
            {
              code: 'E_TRANSLATE_NOT_CONFIGURED',
              message: t(locale, 'E_TRANSLATE_NOT_CONFIGURED'),
            },
          ],
        })
      }
      if (error instanceof TranslationQuotaError) {
        logger.warn({ err: error.message }, 'translation quota reached')
        return ctx.response.status(429).send({
          errors: [{ code: 'E_TRANSLATE_QUOTA', message: t(locale, 'E_TRANSLATE_QUOTA') }],
        })
      }
      if (error instanceof TranslationFailedError) {
        logger.warn({ err: error.message }, 'translation failed')
        return ctx.response.status(502).send({
          errors: [{ code: 'E_TRANSLATE_FAILED', message: t(locale, 'E_TRANSLATE_FAILED') }],
        })
      }
      throw error
    }
  }
}
