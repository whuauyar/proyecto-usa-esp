import { InvoiceSchema } from '#database/schema'
import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Customer from '#models/customer'
import Job from '#models/job'
import Estimate from '#models/estimate'
import InvoiceLine from '#models/invoice_line'

export const INVOICE_STATUSES = ['draft', 'issued', 'paid', 'void'] as const
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number]

export default class Invoice extends InvoiceSchema {
  declare status: InvoiceStatus

  @belongsTo(() => Customer)
  declare customer: BelongsTo<typeof Customer>

  @belongsTo(() => Job)
  declare job: BelongsTo<typeof Job>

  @belongsTo(() => Estimate)
  declare estimate: BelongsTo<typeof Estimate>

  @hasMany(() => InvoiceLine, { onQuery: (q) => q.orderBy('position').orderBy('id') })
  declare lines: HasMany<typeof InvoiceLine>
}
