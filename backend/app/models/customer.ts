import { CustomerSchema } from '#database/schema'
import { hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import Job from '#models/job'

export default class Customer extends CustomerSchema {
  @hasMany(() => Job)
  declare jobs: HasMany<typeof Job>
}
