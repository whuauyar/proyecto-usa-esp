import { BaseMail } from '@adonisjs/mail'
import env from '#start/env'
import type User from '#models/user'
import { RESET_TTL_MINUTES } from '#services/account_service'

const esc = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

type Mode = 'forgot' | 'admin'

const LABELS = {
  en: {
    subject: { forgot: 'Your temporary password', admin: 'Your temporary password' },
    hello: (name: string) => `Hi ${name},`,
    intro: {
      forgot:
        'We received a request to reset the password of your account. Use this temporary password to sign in:',
      admin: 'An administrator set a temporary password for your account. Use it to sign in:',
    },
    button: 'Sign in',
    next: 'Right after signing in you will be asked to choose your own password.',
    expires: `The temporary password works once and expires in ${RESET_TTL_MINUTES} minutes.`,
    ignore:
      'If you did not ask for this, you can ignore this email: your current password keeps working.',
    email: 'Your email',
  },
  es: {
    subject: { forgot: 'Tu contraseña temporal', admin: 'Tu contraseña temporal' },
    hello: (name: string) => `Hola ${name}:`,
    intro: {
      forgot:
        'Recibimos una solicitud para restablecer la contraseña de tu cuenta. Usa esta contraseña temporal para entrar:',
      admin: 'Un administrador puso una contraseña temporal en tu cuenta. Úsala para entrar:',
    },
    button: 'Iniciar sesión',
    next: 'Al entrar te pediremos que elijas tu contraseña definitiva.',
    expires: `La contraseña temporal sirve una sola vez y caduca en ${RESET_TTL_MINUTES} minutos.`,
    ignore: 'Si no lo pediste, ignora este correo: tu contraseña actual sigue funcionando.',
    email: 'Tu correo',
  },
}

/** Dirección de la web (sin /api): FRONTEND_URL o, si no, APP_URL */
export function frontendUrl() {
  const base = env.get('FRONTEND_URL') ?? env.get('APP_URL').replace(/\/api\/?$/, '')
  return base.replace(/\/$/, '')
}

export function loginLink(email: string) {
  return `${frontendUrl()}/login?email=${encodeURIComponent(email)}`
}

/**
 * Correo con la contraseña temporal, en el idioma del usuario.
 * - forgot: la pidió el usuario ("Olvidé mi contraseña"); su contraseña actual sigue valiendo.
 * - admin: la puso el superadmin; ya es su contraseña, con cambio obligatorio al entrar.
 */
export default class PasswordResetMail extends BaseMail {
  constructor(
    private user: User,
    private temporaryPassword: string,
    private mode: Mode = 'forgot'
  ) {
    super()
  }

  prepare() {
    const l = LABELS[this.user.locale === 'es' ? 'es' : 'en']
    const link = loginLink(this.user.email)
    const name = this.user.fullName || this.user.email
    const pass = this.temporaryPassword
    const footer = this.mode === 'forgot' ? [l.expires, l.ignore] : []
    this.message
      .to(this.user.email)
      .subject(l.subject[this.mode])
      .html(
        `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<div style="max-width:520px;margin:0 auto;padding:24px">
  <div style="background:#fff;padding:24px;border-radius:12px">
    <p style="margin-top:0">${esc(l.hello(name))}</p>
    <p>${esc(l.intro[this.mode])}</p>
    <p style="margin:20px 0;text-align:center"><span style="display:inline-block;font-family:Consolas,Menlo,monospace;font-size:22px;letter-spacing:2px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;padding:12px 18px">${esc(pass)}</span></p>
    <p style="color:#475569;font-size:13px">${esc(l.email)}: ${esc(this.user.email)}</p>
    <p>${esc(l.next)}</p>
    <p style="margin:24px 0"><a href="${esc(link)}" style="display:inline-block;background:#1F5C99;color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;font-weight:bold">${esc(l.button)}</a></p>
    ${footer.map((line) => `<p style="color:#64748b;font-size:13px">${esc(line)}</p>`).join('\n    ')}
  </div>
</div></body></html>`
      )
      .text(
        [
          l.hello(name),
          '',
          l.intro[this.mode],
          '',
          pass,
          '',
          `${l.email}: ${this.user.email}`,
          l.next,
          '',
          `${l.button}: ${link}`,
          '',
          ...footer,
        ].join('\n')
      )
  }
}
