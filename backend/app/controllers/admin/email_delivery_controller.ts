import type { HttpContext } from '@adonisjs/core/http'
import mail from '@adonisjs/mail/services/main'
import { BaseMail } from '@adonisjs/mail'
import env from '#start/env'
import { detectMailer } from '#config/mail'
import { resolveFromAddress } from '#mails/smtp_options'

/** Qué proveedor se usa y si tiene lo necesario (sin mostrar claves) */
export function emailDeliveryStatus() {
  const provider = detectMailer()
  const from = resolveFromAddress(provider, {
    MAIL_FROM_ADDRESS: env.get('MAIL_FROM_ADDRESS'),
    SMTP_USER: env.get('SMTP_USER'),
  })
  const missing: string[] = []
  if (provider === 'brevo' && !env.get('BREVO_API_KEY')) missing.push('BREVO_API_KEY')
  if (provider === 'resend' && !env.get('RESEND_API_KEY')) missing.push('RESEND_API_KEY')
  if (provider === 'smtp') {
    if (!env.get('SMTP_HOST')) missing.push('SMTP_HOST')
    if (!env.get('SMTP_USER')) missing.push('SMTP_USER')
    if (env.get('SMTP_USER') && !env.get('SMTP_PASSWORD')) missing.push('SMTP_PASSWORD')
  }
  if (['brevo', 'resend', 'smtp'].includes(provider) && !from) missing.push('MAIL_FROM_ADDRESS')
  const sends = ['brevo', 'resend', 'smtp'].includes(provider)
  return {
    provider,
    sendsRealEmail: sends,
    configured: sends && missing.length === 0,
    missing:
      provider === 'none' ? ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'MAIL_FROM_ADDRESS'] : missing,
    fromAddress: from,
    fromName: env.get('MAIL_FROM_NAME') ?? null,
    ...(provider === 'smtp'
      ? { smtpHost: env.get('SMTP_HOST') ?? null, smtpPort: env.get('SMTP_PORT') ?? 587 }
      : {}),
  }
}

class TestEmail extends BaseMail {
  constructor(
    private to: string,
    private provider: string
  ) {
    super()
  }

  prepare() {
    const when = new Date().toISOString()
    this.message
      .to(this.to)
      .subject('Test email / Correo de prueba')
      .text(
        `This is a test email sent with "${this.provider}" at ${when}.\nEste es un correo de prueba enviado con "${this.provider}".`
      )
      .html(
        `<p>This is a test email sent with <b>${this.provider}</b> at ${when}.</p><p>Este es un correo de prueba enviado con <b>${this.provider}</b>.</p>`
      )
  }
}

/**
 * Superadmin → "Email delivery": estado del correo y botón de prueba.
 */
export default class EmailDeliveryController {
  show() {
    return { data: emailDeliveryStatus() }
  }

  /** POST /admin/email-delivery/test → envía un correo al usuario conectado; muestra el error real */
  async test({ auth, response }: HttpContext) {
    const user = auth.getUserOrFail()
    const status = emailDeliveryStatus()
    try {
      await mail.send(new TestEmail(user.email, status.provider))
      return { data: { ok: true, to: user.email, provider: status.provider } }
    } catch (error) {
      const message = String((error as Error)?.message ?? error).slice(0, 500)
      return response.status(502).send({ errors: [{ code: 'E_MAIL_FAILED', message }] })
    }
  }
}
