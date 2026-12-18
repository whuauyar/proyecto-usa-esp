import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import type { Authenticators } from '@adonisjs/auth/types'
import AppError from '#exceptions/app_error'

/**
 * Con una contraseña temporal (must_change_password) solo se puede ver la sesión,
 * cerrarla, cambiar el idioma y poner la contraseña definitiva.
 */
const ALLOWED_WITH_TEMPORARY_PASSWORD = new Set([
  '/auth/me',
  '/auth/logout',
  '/account/password',
  '/account/profile',
])

/**
 * Auth middleware is used authenticate HTTP requests and deny
 * access to unauthenticated users.
 */
export default class AuthMiddleware {
  async handle(
    ctx: HttpContext,
    next: NextFn,
    options: {
      guards?: (keyof Authenticators)[]
    } = {}
  ) {
    await ctx.auth.authenticateUsing(options.guards)
    const user = ctx.auth.user as { mustChangePassword?: boolean } | undefined
    if (
      user?.mustChangePassword &&
      !ALLOWED_WITH_TEMPORARY_PASSWORD.has(ctx.route?.pattern ?? '')
    ) {
      throw new AppError('E_PASSWORD_CHANGE_REQUIRED', 403)
    }
    return next()
  }
}
