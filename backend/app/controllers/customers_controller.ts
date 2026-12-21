import type { HttpContext } from '@adonisjs/core/http'
import Customer from '#models/customer'
import Job from '#models/job'
import AppError from '#exceptions/app_error'
import { findForTenant, forTenant } from '#helpers/tenant'
import { customerJson } from '#serializers/business'
import { createCustomerValidator, updateCustomerValidator } from '#validators/business'
import { requestLocale, t } from '#i18n/index'
import { nextCustomerCode } from '#services/customer_codes'

export default class CustomersController {
  async index(ctx: HttpContext) {
    const q = ctx.request.input('q')
    const query = forTenant(Customer.query(), ctx).orderBy('name')
    if (q) query.whereILike('name', `%${q}%`)
    return { data: (await query).map(customerJson) }
  }

  async store(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(createCustomerValidator, {
      meta: { companyId: ctx.tenant.companyId },
    })
    const companyId = ctx.tenant.companyId
    const customer = await Customer.create({
      ...payload,
      companyId,
      externalCode: await nextCustomerCode(companyId),
    })
    ctx.response.status(201)
    return { data: customerJson(customer) }
  }

  async show(ctx: HttpContext) {
    return { data: customerJson(await findForTenant(Customer, ctx, ctx.params.id)) }
  }

  async update(ctx: HttpContext) {
    const customer = await findForTenant(Customer, ctx, ctx.params.id)
    const payload = await ctx.request.validateUsing(updateCustomerValidator, {
      meta: { companyId: ctx.tenant.companyId, id: customer.id },
    })
    customer.merge(payload)
    await customer.save()
    return { data: customerJson(customer) }
  }

  async destroy(ctx: HttpContext) {
    const customer = await findForTenant(Customer, ctx, ctx.params.id)
    const jobs = await Job.query().where('customer_id', customer.id).first()
    if (jobs) throw new AppError('E_IN_USE', 409)
    await customer.delete()
    return { message: t(requestLocale(ctx), 'DELETED') }
  }
}
