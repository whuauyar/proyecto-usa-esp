import type { HttpContext } from '@adonisjs/core/http'

/**
 * Aplica el filtro de empresa a cualquier consulta de Lucid.
 *
 *   const clients = await forTenant(Client.query(), ctx)
 */
export function forTenant<Q extends { where: (column: string, value: any) => Q }>(
  query: Q,
  ctx: HttpContext
): Q {
  return query.where('company_id', ctx.tenant.companyId)
}
