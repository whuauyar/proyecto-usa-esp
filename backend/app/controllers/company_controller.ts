import type { HttpContext } from '@adonisjs/core/http'
import CompanyTransformer from '#transformers/company_transformer'
import { companySettingsValidator } from '#validators/public'

/**
 * Rutas del panel de empresa (company_admin). Usan ctx.tenant.
 */
export default class CompanyController {
  /**
   * GET /company → empresa del usuario autenticado
   */
  async show({ tenant, serialize }: HttpContext) {
    return serialize(CompanyTransformer.transform(tenant.company))
  }

  /**
   * PATCH /company/settings → ajustes que el propio admin puede cambiar
   * (por ahora, el correo que recibe los avisos de nuevos contactos)
   */
  async updateSettings({ tenant, request, serialize }: HttpContext) {
    const { notificationEmail } = await request.validateUsing(companySettingsValidator)
    tenant.company.notificationEmail = notificationEmail
    await tenant.company.save()
    return serialize(CompanyTransformer.transform(tenant.company))
  }
}
