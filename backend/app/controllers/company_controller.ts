import type { HttpContext } from '@adonisjs/core/http'
import CompanyTransformer from '#transformers/company_transformer'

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
}
