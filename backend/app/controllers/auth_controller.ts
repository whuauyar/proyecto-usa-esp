import User from '#models/user'
import Company from '#models/company'
import AppError from '#exceptions/app_error'
import { loginValidator } from '#validators/auth'
import type { HttpContext } from '@adonisjs/core/http'
import UserTransformer from '#transformers/user_transformer'
import CompanyTransformer from '#transformers/company_transformer'
import { requestLocale, t } from '#i18n/index'

export default class AuthController {
  /**
   * POST /auth/login → { data: { token, user, company } }
   */
  async login({ request, serialize }: HttpContext) {
    const { email, password } = await request.validateUsing(loginValidator)
    const user = await User.verifyCredentials(email, password)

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
}
