import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import type { Role } from '#models/user'
import AppError from '#exceptions/app_error'

/**
 * Permite el paso solo a los roles indicados. Debe ir después de `auth`.
 *
 *   router.get(...).use(middleware.role({ roles: ['superadmin'] }))
 */
export default class RoleMiddleware {
  async handle(ctx: HttpContext, next: NextFn, options: { roles: Role[] }) {
    const user = ctx.auth.getUserOrFail()
    if (!options.roles.includes(user.role)) {
      throw AppError.forbidden()
    }
    return next()
  }
}
