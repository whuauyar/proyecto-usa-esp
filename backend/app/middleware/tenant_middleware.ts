import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import Company from '#models/company'
import AppError from '#exceptions/app_error'

/**
 * Resuelve la empresa (tenant) del usuario autenticado y la deja en
 * `ctx.tenant`. Debe ir después de `auth`.
 *
 * Toda consulta de tablas de negocio (clientes, trabajos, invoices...) debe
 * filtrarse con `ctx.tenant.companyId`, por ejemplo con el helper
 * `forTenant(Model.query(), ctx)` de app/helpers/tenant.ts. Nunca se acepta un
 * company_id que venga del cliente.
 */
export default class TenantMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const user = ctx.auth.getUserOrFail()

    if (!user.companyId) {
      throw AppError.noCompany()
    }

    const company = await Company.find(user.companyId)
    if (!company || !company.isActive) {
      throw AppError.inactive()
    }

    ctx.tenant = { companyId: company.id, company }
    return next()
  }
}

declare module '@adonisjs/core/http' {
  export interface HttpContext {
    tenant: { companyId: number; company: Company }
  }
}
