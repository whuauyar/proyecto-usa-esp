import { UserSchema } from '#database/schema'
import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'
import { type AccessToken, DbAccessTokensProvider } from '@adonisjs/auth/access_tokens'
import Company from '#models/company'

export const ROLES = ['superadmin', 'company_admin'] as const
export type Role = (typeof ROLES)[number]

// Función (no el servicio): así el hash se resuelve al usarlo, aunque el modelo se importe
// antes de iniciar la app (pasa en los comandos ace).
export default class User extends compose(
  UserSchema,
  withAuthFinder(() => hash.use())
) {
  static accessTokens = DbAccessTokensProvider.forModel(User, {
    expiresIn: '30 days',
  })
  declare currentAccessToken?: AccessToken

  declare role: Role

  @belongsTo(() => Company)
  declare company: BelongsTo<typeof Company>

  /** ¿Tiene firma guardada en "Mi cuenta"? */
  get hasSignature() {
    return Boolean(this.signature)
  }

  get isSuperadmin() {
    return this.role === 'superadmin'
  }

  get initials() {
    const [first, last] = this.fullName ? this.fullName.split(' ') : this.email.split('@')
    if (first && last) {
      return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase()
    }
    return `${first.slice(0, 2)}`.toUpperCase()
  }
}
