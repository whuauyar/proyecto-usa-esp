import { JobSchema } from '#database/schema'
import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Customer from '#models/customer'
import JobPhoto from '#models/job_photo'
import PortfolioCategory from '#models/portfolio_category'

export const WORK_TYPES = ['interior', 'exterior', 'other'] as const
export const JOB_STATUSES = ['active', 'on_hold', 'completed'] as const

export default class Job extends JobSchema {
  declare workType: (typeof WORK_TYPES)[number]
  declare status: (typeof JOB_STATUSES)[number]

  @belongsTo(() => Customer)
  declare customer: BelongsTo<typeof Customer>

  @belongsTo(() => PortfolioCategory, { foreignKey: 'categoryId' })
  declare category: BelongsTo<typeof PortfolioCategory>

  @hasMany(() => JobPhoto, { onQuery: (q) => q.orderBy('position').orderBy('id') })
  declare photos: HasMany<typeof JobPhoto>
}
