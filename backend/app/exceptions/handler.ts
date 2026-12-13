import app from '@adonisjs/core/services/app'
import { type HttpContext, ExceptionHandler } from '@adonisjs/core/http'
import { errors as vineErrors } from '@vinejs/vine'
import { hasMessage, requestLocale, t } from '#i18n/index'

type ApiError = { code: string; message: string; field?: string; rule?: string }

export default class HttpExceptionHandler extends ExceptionHandler {
  protected debug = !app.inProduction

  /**
   * Todas las respuestas de error tienen la forma:
   *   { errors: [{ code, message, field?, rule? }] }
   * `code` es estable (el frontend lo traduce); `message` ya viene traducido.
   */
  async handle(error: unknown, ctx: HttpContext) {
    const locale = requestLocale(ctx)

    if (error instanceof vineErrors.E_VALIDATION_ERROR) {
      const list: ApiError[] = (error.messages as any[]).map((m) => {
        const key = `validation.${m.rule}`
        return {
          code: 'E_VALIDATION_ERROR',
          field: m.field,
          rule: m.rule,
          message: t(locale, hasMessage(key) ? key : 'validation.default', {
            field: m.field,
            ...(m.meta ?? {}),
          }),
        }
      })
      return ctx.response.status(422).send({ errors: list })
    }

    const err = error as { code?: string; status?: number; message?: string }
    const status = err.status ?? 500
    let code = err.code ?? 'E_SERVER_ERROR'
    if (status === 404 && !hasMessage(code)) code = 'E_ROW_NOT_FOUND'
    if (status >= 500 && !hasMessage(code)) code = 'E_SERVER_ERROR'

    if (status >= 500 && this.debug) {
      return super.handle(error, ctx)
    }

    const message = hasMessage(code) ? t(locale, code) : (err.message ?? code)
    return ctx.response.status(status).send({ errors: [{ code, message }] })
  }

  async report(error: unknown, ctx: HttpContext) {
    return super.report(error, ctx)
  }
}
