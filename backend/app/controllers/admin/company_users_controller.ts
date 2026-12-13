import User from '#models/user'
import Company from '#models/company'
import type { HttpContext } from '@adonisjs/core/http'
import UserTransformer from '#transformers/user_transformer'
import { createCompanyUserValidator, updateCompanyUserValidator } from '#validators/company_user'
import { requestLocale, t } from '#i18n/index'

/**
 * Administradores de una empresa (solo superadmin).
 * Siempre se filtra por la empresa de la URL: no se puede tocar un usuario de
 * otra empresa ni a un superadmin.
 */
export default class CompanyUsersController {
  private async findUser(companyId: number, userId: number) {
    return User.query().where('company_id', companyId).where('id', userId).firstOrFail()
  }

  async index({ params, serialize }: HttpContext) {
    const company = await Company.findOrFail(params.companyId)
    const users = await User.query().where('company_id', company.id).orderBy('full_name', 'asc')
    return serialize(UserTransformer.transform(users))
  }

  async store({ params, request, response, serialize }: HttpContext) {
    const company = await Company.findOrFail(params.companyId)
    const payload = await request.validateUsing(createCompanyUserValidator)
    const user = await User.create({
      ...payload,
      locale: payload.locale ?? company.defaultLocale,
      companyId: company.id,
      role: 'company_admin',
    })
    await user.refresh()
    response.status(201)
    return serialize(UserTransformer.transform(user))
  }

  async show({ params, serialize }: HttpContext) {
    const user = await this.findUser(params.companyId, params.id)
    return serialize(UserTransformer.transform(user))
  }

  async update({ params, request, serialize }: HttpContext) {
    const user = await this.findUser(params.companyId, params.id)
    const payload = await request.validateUsing(updateCompanyUserValidator, {
      meta: { userId: user.id },
    })
    user.merge(payload)
    await user.save()
    return serialize(UserTransformer.transform(user))
  }

  async destroy(ctx: HttpContext) {
    const user = await this.findUser(ctx.params.companyId, ctx.params.id)
    await user.delete()
    return { message: t(requestLocale(ctx), 'DELETED') }
  }
}
