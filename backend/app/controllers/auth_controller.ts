import User from '#models/user'
import Company from '#models/company'
import AppError from '#exceptions/app_error'
import { loginValidator } from '#validators/auth'
import type { HttpContext } from '@adonisjs/core/http'
import UserTransformer from '#transformers/user_transformer'
import CompanyTransformer from '#transformers/company_transformer'
import { requestLocale, t } from '#i18n/index'
import { sendAccountMail } from '#services/company_mailer'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import { forgotPasswordValidator, resetPasswordValidator } from '#validators/account'
import { forgotPasswordLimiter } from '#start/limiter'
import PasswordResetMail from '#mails/password_reset_mail'
import {
  assertPasswordAllowed,
  createResetToken,
  findValidResetToken,
  loginWithTemporaryPassword,
  revokeTokens,
} from '#services/account_service'

export default class AuthController {
  /**
   * POST /auth/login → { data: { token, user, company } }
   * También acepta la contraseña temporal enviada por correo: entonces user.mustChangePassword
   * llega en true y la aplicación pide la contraseña definitiva antes de seguir.
   */
  async login({ request, serialize }: HttpContext) {
    const { email, password } = await request.validateUsing(loginValidator)
    let user: User
    try {
      user = await User.verifyCredentials(email, password)
    } catch (error) {
      const candidate = await User.findBy('email', email)
      if (!candidate || !(await loginWithTemporaryPassword(candidate, password))) throw error
      user = candidate
    }

    const company = user.companyId ? await Company.find(user.companyId) : null
    if (!user.isActive || (company && !company.isActive)) {
      throw AppError.inactive()
    }

    const token = await User.accessTokens.create(user)
    return serialize({
      token: token.value!.release(),
      user: UserTransformer.transform(user),
      company: company ? CompanyTransformer.transform(company) : null,
    })
  }

  /**
   * POST /auth/logout → revoca el token actual
   */
  async logout(ctx: HttpContext) {
    const user = ctx.auth.getUserOrFail()
    if (user.currentAccessToken) {
      await User.accessTokens.delete(user, user.currentAccessToken.identifier)
    }
    return { message: t(requestLocale(ctx), 'LOGGED_OUT') }
  }

  /**
   * GET /auth/me → { data: { user, company } }
   */
  async me({ auth, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    if (!user.isActive) throw AppError.inactive()
    const company = user.companyId ? await Company.find(user.companyId) : null
    return serialize({
      user: UserTransformer.transform(user),
      company: company ? CompanyTransformer.transform(company) : null,
    })
  }

  /**
   * POST /auth/forgot-password { email } → envía una contraseña temporal por correo.
   * Responde siempre lo mismo, exista o no el correo. Límite: 3 por hora por IP y por correo.
   * El correo se envía en segundo plano para que el tiempo de respuesta no delate nada.
   */
  async forgotPassword(ctx: HttpContext) {
    const { email } = await ctx.request.validateUsing(forgotPasswordValidator)
    await forgotPasswordLimiter().consume(`forgot:ip:${ctx.request.ip()}`)
    await forgotPasswordLimiter().consume(`forgot:email:${email}`)

    const user = await User.findBy('email', email)
    const company = user?.companyId ? await Company.find(user.companyId) : null
    if (user && user.isActive && (!company || company.isActive)) {
      const token = await createResetToken(user)
      sendAccountMail(user, new PasswordResetMail(user, token)).catch((error) => {
        logger.error(
          { userId: user.id, err: String(error?.message ?? error) },
          'No se pudo enviar la contraseña temporal por correo (¿falta configurar el correo?)'
        )
      })
    }
    return { message: t(requestLocale(ctx), 'PASSWORD_RESET_SENT') }
  }

  /**
   * POST /auth/reset-password { token, password, passwordConfirmation }
   * token = la contraseña temporal del correo (un solo uso): pone la definitiva y cierra
   * todas las sesiones.
   */
  async resetPassword(ctx: HttpContext) {
    const { token, password } = await ctx.request.validateUsing(resetPasswordValidator)
    const found = await findValidResetToken(token)
    const user = found ? await User.find(found.userId) : null
    if (!found || !user) throw new AppError('E_RESET_TOKEN_INVALID', 400)
    assertPasswordAllowed(password, user.email)

    await db.transaction(async (trx) => {
      user.useTransaction(trx)
      user.password = password
      user.mustChangePassword = false
      await user.save()
      await trx.from('password_reset_tokens').where('user_id', user.id).delete()
    })
    await revokeTokens(user)
    return { message: t(requestLocale(ctx), 'PASSWORD_RESET_DONE') }
  }
}
