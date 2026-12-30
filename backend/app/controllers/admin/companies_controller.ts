import Company from '#models/company'
import type { HttpContext } from '@adonisjs/core/http'
import CompanyTransformer from '#transformers/company_transformer'
import { createCompanyValidator, updateCompanyValidator } from '#validators/company'
import { findMailSettings } from '#services/company_mailer'
import { requestLocale, t } from '#i18n/index'

/**
 * CRUD de empresas (solo superadmin).
 */
export default class CompaniesController {
  async index({ serialize }: HttpContext) {
    const companies = await Company.query().orderBy('name', 'asc')
    return serialize(CompanyTransformer.transform(companies))
  }

  async store({ request, response, serialize }: HttpContext) {
    const payload = await request.validateUsing(createCompanyValidator)
    const company = await Company.create(payload)
    await company.refresh()
    response.status(201)
    return serialize(CompanyTransformer.transform(company))
  }

  async show({ params, serialize }: HttpContext) {
    const company = await Company.findOrFail(params.id)
    return serialize(CompanyTransformer.transform(company))
  }

  async update({ params, request, serialize }: HttpContext) {
    const company = await Company.findOrFail(params.id)
    const { mailFromName, ...payload } = await request.validateUsing(updateCompanyValidator, {
      meta: { companyId: company.id },
    })
    company.merge(payload)
    await company.save()
    // Es el mismo dato que la pantalla Correo; sin cuenta configurada no hay dónde guardarlo
    if (mailFromName !== undefined) {
      const settings = await findMailSettings(company.id)
      await settings?.merge({ fromName: mailFromName || null }).save()
    }
    return serialize(CompanyTransformer.transform(company))
  }

  async destroy(ctx: HttpContext) {
    const company = await Company.findOrFail(ctx.params.id)
    await company.delete()
    return { message: t(requestLocale(ctx), 'DELETED') }
  }
}
