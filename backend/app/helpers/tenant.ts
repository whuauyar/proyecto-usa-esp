import type { HttpContext } from '@adonisjs/core/http'
import type { LucidModel } from '@adonisjs/lucid/types/model'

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

/**
 * Busca un registro por id DENTRO de la empresa del usuario; si es de otra
 * empresa responde 404 (no se revela que existe).
 */
export async function findForTenant<M extends LucidModel>(
  model: M,
  ctx: HttpContext,
  id: number | string
): Promise<InstanceType<M>> {
  return model.query().where('company_id', ctx.tenant.companyId).where('id', id).firstOrFail()
}
