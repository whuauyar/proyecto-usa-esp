import type { HttpContext } from '@adonisjs/core/http'
import {
  type AdminScope,
  createUser,
  deleteUser,
  listUsers,
  setPassword,
  updateUser,
} from '#services/admin_users'

const SCOPE: AdminScope = { role: 'superadmin', companyId: null }

/**
 * Otros superadmins (solo superadmin). Nadie puede desactivarse ni eliminarse
 * a sí mismo, y siempre queda al menos un superadmin activo.
 */
export default class SuperadminsController {
  index(ctx: HttpContext) {
    return listUsers(SCOPE, ctx)
  }

  store(ctx: HttpContext) {
    return createUser(SCOPE, 'en', ctx)
  }

  update(ctx: HttpContext) {
    return updateUser(SCOPE, ctx.params.id, ctx)
  }

  password(ctx: HttpContext) {
    return setPassword(SCOPE, ctx.params.id, ctx)
  }

  destroy(ctx: HttpContext) {
    return deleteUser(SCOPE, ctx.params.id, ctx)
  }
}
