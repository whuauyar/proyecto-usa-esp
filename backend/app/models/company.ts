import { CompanySchema } from '#database/schema'
import { hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import env from '#start/env'
import User from '#models/user'

/**
 * Empresa (tenant). Cada empresa tiene su logo, colores, WhatsApp e idioma.
 */
export default class Company extends CompanySchema {
  @hasMany(() => User)
  declare users: HasMany<typeof User>

  /**
   * URL pública del logo, servida por la API (GET /companies/:id/logo).
   * El parámetro v cambia con cada archivo nuevo para evitar la caché.
   */
  get logoUrl(): string | null {
    if (!this.logoPath) return null
    const version =
      this.logoPath
        .split('/')
        .pop()
        ?.replace(/\.\w+$/, '') ?? ''
    return `${env.get('APP_URL')}/companies/${this.id}/logo?v=${version}`
  }
}
