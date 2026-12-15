import { BaseMail } from '@adonisjs/mail'
import env from '#start/env'
import type User from '#models/user'
import { RESET_TTL_MINUTES } from '#services/account_service'

const esc = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

const LABELS = {
  en: {
    subject: 'Reset your password',
    hello: (name: string) => `Hi ${name},`,
    intro: 'We received a request to reset the password of your account.',
    button: 'Choose a new password',
    expires: `This link works once and expires in ${RESET_TTL_MINUTES} minutes.`,
    ignore: 'If you did not ask for this, you can ignore this email: your password stays the same.',
  },
  es: {
    subject: 'Restablece tu contraseña',
    hello: (name: string) => `Hola ${name}:`,
    intro: 'Recibimos una solicitud para restablecer la contraseña de tu cuenta.',
    button: 'Elegir una contraseña nueva',
    expires: `El enlace sirve una sola vez y caduca en ${RESET_TTL_MINUTES} minutos.`,
    ignore: 'Si no lo pediste, ignora este correo: tu contraseña no cambia.',
  },
}

/** Dirección de la web (sin /api): FRONTEND_URL o, si no, APP_URL */
export function frontendUrl() {
  const base = env.get('FRONTEND_URL') ?? env.get('APP_URL').replace(/\/api\/?$/, '')
  return base.replace(/\/$/, '')
}

export function resetLink(token: string) {
  return `${frontendUrl()}/reset-password?token=${encodeURIComponent(token)}`
}

/** Correo con el enlace para restablecer la contraseña, en el idioma del usuario */
export default class PasswordResetMail extends BaseMail {
  constructor(
    private user: User,
    private token: string
  ) {
    super()
  }

  prepare() {
    const l = LABELS[this.user.locale === 'es' ? 'es' : 'en']
    const link = resetLink(this.token)
    const name = this.user.fullName || this.user.email
    this.message
      .to(this.user.email)
      .subject(l.subject)
      .html(
        `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<div style="max-width:520px;margin:0 auto;padding:24px">
  <div style="background:#fff;padding:24px;border-radius:12px">
    <p style="margin-top:0">${esc(l.hello(name))}</p>
    <p>${esc(l.intro)}</p>
    <p style="margin:24px 0"><a href="${esc(link)}" style="display:inline-block;background:#1F5C99;color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;font-weight:bold">${esc(l.button)}</a></p>
    <p style="color:#64748b;font-size:13px">${esc(l.expires)}</p>
    <p style="color:#64748b;font-size:13px;margin-bottom:0">${esc(l.ignore)}</p>
  </div>
</div></body></html>`
      )
      .text(
        [l.hello(name), '', l.intro, '', `${l.button}: ${link}`, '', l.expires, l.ignore].join('\n')
      )
  }
}
