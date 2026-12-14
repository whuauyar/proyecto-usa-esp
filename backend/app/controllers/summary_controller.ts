import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { round2 } from '#services/document_lines'

/**
 * GET /company/summary → conteos y totales por estado + nº de clientes y obras
 */
export default class SummaryController {
  async show(ctx: HttpContext) {
    const companyId = ctx.tenant.companyId
    const byStatus = async (table: string) => {
      const rows = await db
        .from(table)
        .where('company_id', companyId)
        .groupBy('status')
        .select('status')
        .count('* as count')
        .sum('total as total')
      return Object.fromEntries(
        rows.map((r) => [r.status, { count: Number(r.count), total: round2(Number(r.total ?? 0)) }])
      )
    }
    const count = async (table: string) =>
      Number((await db.from(table).where('company_id', companyId).count('* as c').first())?.c ?? 0)

    return {
      data: {
        customers: await count('customers'),
        jobs: await count('jobs'),
        newContacts: Number(
          (
            await db
              .from('contact_requests')
              .where('company_id', companyId)
              .where('status', 'new')
              .count('* as c')
              .first()
          )?.c ?? 0
        ),
        pendingRatings: Number(
          (
            await db
              .from('ratings')
              .where('company_id', companyId)
              .where('status', 'pending')
              .count('* as c')
              .first()
          )?.c ?? 0
        ),
        estimates: await byStatus('estimates'),
        invoices: await byStatus('invoices'),
      },
    }
  }
}
