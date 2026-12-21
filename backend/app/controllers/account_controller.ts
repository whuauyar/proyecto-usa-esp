import hash from '@adonisjs/core/services/hash'
import type { HttpContext } from '@adonisjs/core/http'
import type User from '#models/user'
import UserTransformer from '#transformers/user_transformer'
import {
  changeEmailValidator,
  changePasswordValidator,
  updateProfileValidator,
} from '#validators/account'
import { saveSignatureValidator } from '#validators/signed_document'
import { normalizeSignature } from '#services/signed_documents'
import { assertPasswordAllowed, fieldError, revokeTokens } from '#services/account_service'
import { requestLocale, t } from '#i18n/index'

/**
 * "Mi cuenta": cada usuario cambia su nombre, su correo (con la contraseña actual)
 * y su contraseña (actual + nueva + confirmación). Al cambiar el correo o la
 * contraseña se cierran sus otras sesiones; la actual sigue abierta.
 */
export default class AccountController {
  private async checkCurrentPassword(user: User, password: string) {
    if (!(await hash.verify(user.password, password))) {
      throw fieldError('currentPassword', 'currentPassword')
    }
  }

  /** PATCH /account/profile { fullName?, locale? } */
  async updateProfile({ auth, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const payload = await request.validateUsing(updateProfileValidator)
    user.merge(payload)
    await user.save()
    return serialize(UserTransformer.transform(user))
  }

  /** PATCH /account/email { email, currentPassword } */
  async changeEmail({ auth, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { email, currentPassword } = await request.validateUsing(changeEmailValidator, {
      meta: { userId: user.id },
    })
    await this.checkCurrentPassword(user, currentPassword)
    if (email !== user.email) {
      user.email = email
      await user.save()
      await revokeTokens(user, user.currentAccessToken?.identifier)
    }
    return serialize(UserTransformer.transform(user))
  }

  /**
   * PATCH /account/password { currentPassword, password, passwordConfirmation }
   * Con una contraseña temporal, currentPassword es la temporal y esto quita el cambio obligatorio.
   */
  async changePassword(ctx: HttpContext) {
    const user = ctx.auth.getUserOrFail()
    const { currentPassword, password } = await ctx.request.validateUsing(changePasswordValidator)
    await this.checkCurrentPassword(user, currentPassword)
    assertPasswordAllowed(password, user.email)
    if (password === currentPassword) throw fieldError('password', 'passwordSameAsCurrent')
    user.password = password
    user.mustChangePassword = false
    await user.save()
    await revokeTokens(user, user.currentAccessToken?.identifier)
    return { message: t(requestLocale(ctx), 'PASSWORD_CHANGED') }
  }

  /** GET /account/signature → firma guardada del usuario (para firmar contratos y recibos) */
  async showSignature({ auth }: HttpContext) {
    return { data: { image: auth.getUserOrFail().signature ?? null } }
  }

  /** PUT /account/signature { image } (PNG en data URL dibujado en pantalla) */
  async saveSignature({ auth, request }: HttpContext) {
    const user = auth.getUserOrFail()
    const { image } = await request.validateUsing(saveSignatureValidator)
    user.signature = await normalizeSignature(image)
    await user.save()
    return { data: { image: user.signature } }
  }

  async deleteSignature({ auth }: HttpContext) {
    const user = auth.getUserOrFail()
    user.signature = null
    await user.save()
    return { data: { image: null } }
  }
}
