import Company from '#models/company'
import type { HttpContext } from '@adonisjs/core/http'
import {
  type AdminScope,
  createUser,
  deleteUser,
  findScopedUser,
  listUsers,
  setPassword,
  updateUser,
} from '#services/admin_users'
import UserTransformer from '#transformers/user_transformer'

/**
 * Administradores de una empresa (solo superadmin).
 * Siempre se filtra por la empresa de la URL: no se puede tocar un usuario de
 * otra empresa ni a un superadmin.
 */
export default class CompanyUsersController {
  private async scope(ctx: HttpContext): Promise<{ company: Company; scope: AdminScope }> {
    const company = await Company.findOrFail(ctx.params.companyId)
    return { company, scope: { role: 'company_admin', companyId: company.id } }
  }

  async index(ctx: HttpContext) {
    return listUsers((await this.scope(ctx)).scope, ctx)
  }

  async store(ctx: HttpContext) {
    const { company, scope } = await this.scope(ctx)
    return createUser(scope, company.defaultLocale === 'es' ? 'es' : 'en', ctx)
  }

  async show(ctx: HttpContext) {
    const user = await findScopedUser((await this.scope(ctx)).scope, ctx.params.id)
    return ctx.serialize(UserTransformer.transform(user))
  }

  async update(ctx: HttpContext) {
    return updateUser((await this.scope(ctx)).scope, ctx.params.id, ctx)
  }

  async password(ctx: HttpContext) {
    return setPassword((await this.scope(ctx)).scope, ctx.params.id, ctx)
  }

  async destroy(ctx: HttpContext) {
    return deleteUser((await this.scope(ctx)).scope, ctx.params.id, ctx)
  }
}
