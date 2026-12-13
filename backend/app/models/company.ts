import { CompanySchema } from '#database/schema'
import { hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import User from '#models/user'

/**
 * Empresa (tenant). Cada empresa tiene su logo, colores, WhatsApp e idioma.
 */
export default class Company extends CompanySchema {
  @hasMany(() => User)
  declare users: HasMany<typeof User>
}
