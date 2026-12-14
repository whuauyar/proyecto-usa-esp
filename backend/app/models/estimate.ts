import { EstimateSchema } from '#database/schema'
import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Customer from '#models/customer'
import Job from '#models/job'
import EstimateLine from '#models/estimate_line'
import Invoice from '#models/invoice'

export const ESTIMATE_STATUSES = ['draft', 'sent', 'approved', 'rejected', 'invoiced', 'void'] as const
export type EstimateStatus = (typeof ESTIMATE_STATUSES)[number]

/**
 * Presupuesto ("Billing Statement" en los Excel de BBB).
 */
export default class Estimate extends EstimateSchema {
  declare status: EstimateStatus

  @belongsTo(() => Customer)
  declare customer: BelongsTo<typeof Customer>

  @belongsTo(() => Job)
  declare job: BelongsTo<typeof Job>

  @hasMany(() => EstimateLine, { onQuery: (q) => q.orderBy('position').orderBy('id') })
  declare lines: HasMany<typeof EstimateLine>

  @hasMany(() => Invoice)
  declare invoices: HasMany<typeof Invoice>
}
