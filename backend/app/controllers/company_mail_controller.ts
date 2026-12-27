import type { HttpContext } from '@adonisjs/core/http'
import Company from '#models/company'
import CompanyMailSetting from '#models/company_mail_setting'
import AppError from '#exceptions/app_error'
import TestEmail from '#mails/test_email'
import { fieldError } from '#services/account_service'
import {
  companyMailAvailability,
  findMailSettings,
  ownMailer,
  verifyAccount,
} from '#services/company_mailer'
import { mailAccountLimiter } from '#start/limiter'
import { companyMailValidator } from '#validators/company_mail'

/** Correos personales de Microsoft: ya no aceptan usuario y contraseña por SMTP */
const MICROSOFT_PERSONAL = /@(hotmail|outlook|live|msn)\.[a-z.]+$/

/** Nunca incluye la contraseña, solo si hay una guardada */
function present(company: Company, settings: CompanyMailSetting | null) {
  return {
    companyName: company.name,
    settings: settings && {
      fromAddress: settings.fromAddress,
      fromName: settings.fromName,
      provider: settings.provider,
      host: settings.host,
      port: settings.port,
      username: settings.username,
      hasPassword: settings.password !== null,
    },
  }
}

/** Muestra el motivo que da el servidor de correo, para que se pueda corregir */
function smtpFailure({ response }: HttpContext, error: any) {
  if (error instanceof AppError) throw error
  const code = error?.code === 'EAUTH' ? 'E_SMTP_AUTH' : 'E_SMTP_FAILED'
  const message = String(error?.message ?? error).slice(0, 500)
  return response.status(422).send({ errors: [{ code, message }] })
}

/**
 * Cuenta de correo de una empresa. La gestionan su admin (/company/mail) y el
 * superadmin (/admin/companies/:id/mail).
 */
export default class CompanyMailController {
  /** ctx.tenant solo existe en las rutas del panel de empresa */
  private company(ctx: HttpContext) {
    return ctx.tenant?.company ?? Company.findOrFail(ctx.params.id)
  }

  async show(ctx: HttpContext) {
    const company = await this.company(ctx)
    const { canSend } = await companyMailAvailability(company.id)
    return { data: { ...present(company, await findMailSettings(company.id)), canSend } }
  }

  /** PUT: comprueba usuario y contraseña con el servidor; si fallan no guarda nada */
  async update(ctx: HttpContext) {
    const company = await this.company(ctx)
    const { password: typed, ...payload } =
      await ctx.request.validateUsing(companyMailValidator)
    if (
      MICROSOFT_PERSONAL.test(payload.fromAddress) ||
      MICROSOFT_PERSONAL.test(payload.username.toLowerCase())
    )
      throw fieldError('fromAddress', 'microsoftPersonal')

    const current = await findMailSettings(company.id)
    // Google muestra la contraseña de aplicación en grupos de 4 letras separados por espacios
    const written = payload.host === 'smtp.gmail.com' ? typed?.replace(/\s/g, '') : typed
    // La guardada solo vale para la misma cuenta y servidor: si no, se podría enviar a otro servidor
    const sameAccount =
      current?.host === payload.host &&
      current.port === payload.port &&
      current.username === payload.username
    const password = written || (sameAccount ? current.password : null)
    if (!password) throw fieldError('password', 'required')

    await mailAccountLimiter().consume(`mail-account:company:${company.id}`)
    try {
      await verifyAccount({ ...payload, password })
    } catch (error) {
      return smtpFailure(ctx, error)
    }

    const settings = current ?? new CompanyMailSetting()
    settings.merge({ ...payload, fromName: payload.fromName || null, companyId: company.id })
    if (written || !current) settings.password = password
    await settings.save()
    return { data: present(company, settings) }
  }

  /** POST .../test → correo de prueba al usuario conectado, desde la cuenta de la empresa */
  async test(ctx: HttpContext) {
    const company = await this.company(ctx)
    const user = ctx.auth.getUserOrFail()
    await mailAccountLimiter().consume(`mail-account:company:${company.id}`)
    try {
      const mailer = await ownMailer(company)
      if (!mailer) throw new AppError('E_MAIL_NOT_CONFIGURED', 409)
      await mailer.send(new TestEmail(user.email, company.name))
      return { data: { to: user.email } }
    } catch (error) {
      return smtpFailure(ctx, error)
    }
  }

  async destroy(ctx: HttpContext) {
    const company = await this.company(ctx)
    await (await findMailSettings(company.id))?.delete()
    return { data: present(company, null) }
  }
}
