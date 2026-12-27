import env from '#start/env'
import app from '@adonisjs/core/services/app'
import { defineConfig, transports } from '@adonisjs/mail'
import { FileTransport } from '#mails/file_transport'
import { DisabledTransport } from '#mails/disabled_transport'
import { BrevoTransport, LogTransport } from '#mails/brevo_transport'
import logger from '@adonisjs/core/services/logger'
import { resolveFromAddress, smtpOptions } from '#mails/smtp_options'

/**
 * Proveedor de correo. Sin MAIL_MAILER se detecta por la clave que haya:
 * BREVO_API_KEY → brevo; RESEND_API_KEY → resend; SMTP_HOST → smtp;
 * si no hay ninguna: 'file' en desarrollo y 'none' en producción.
 */
export function detectMailer() {
  return (
    env.get('MAIL_MAILER') ??
    (env.get('BREVO_API_KEY')
      ? 'brevo'
      : env.get('RESEND_API_KEY')
        ? 'resend'
        : env.get('SMTP_HOST')
          ? 'smtp'
          : app.inProduction
            ? 'none'
            : 'file')
  )
}
const defaultMailer = detectMailer()

/**
 * MAIL_MAILER=brevo  → API HTTP de Brevo (BREVO_API_KEY); sirve con un remitente Gmail verificado
 * MAIL_MAILER=resend → API HTTP de Resend (RESEND_API_KEY); necesita un dominio verificado
 * MAIL_MAILER=smtp   → SMTP (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD[, SMTP_SECURE]);
 *                      Railway solo lo permite en el plan Pro o superior
 * MAIL_MAILER=file   → desarrollo: los correos quedan en backend/tmp/mails
 * MAIL_MAILER=log    → no envía; registra destinatario y asunto
 * MAIL_MAILER=none   → no envía (el contacto queda guardado con el motivo)
 */
/** Dirección del remitente (la cuenta SMTP o MAIL_FROM_ADDRESS); null si no hay */
export function defaultFromAddress(): string | null {
  return resolveFromAddress(defaultMailer, {
    MAIL_FROM_ADDRESS: env.get('MAIL_FROM_ADDRESS'),
    SMTP_USER: env.get('SMTP_USER'),
  })
}

const mailConfig = defineConfig({
  default: defaultMailer,
  from: {
    address: defaultFromAddress() ?? 'no-reply@example.com',
    name: env.get('MAIL_FROM_NAME') ?? 'Proyecto USA-ESP',
  },
  mailers: {
    file: () => new FileTransport(app.tmpPath('mails')),
    none: () => new DisabledTransport(),
    log: () => new LogTransport((data, msg) => logger.info(data, msg)),
    brevo: () => new BrevoTransport(env.get('BREVO_API_KEY') ?? ''),
    smtp: transports.smtp(
      smtpOptions({
        SMTP_HOST: env.get('SMTP_HOST'),
        SMTP_PORT: env.get('SMTP_PORT'),
        SMTP_SECURE: env.get('SMTP_SECURE'),
        SMTP_USER: env.get('SMTP_USER'),
        SMTP_PASSWORD: env.get('SMTP_PASSWORD'),
        SMTP_HELO_NAME: env.get('SMTP_HELO_NAME') ?? process.env.RAILWAY_PUBLIC_DOMAIN,
      })
    ),
    resend: transports.resend({
      key: env.get('RESEND_API_KEY') ?? '',
      baseUrl: 'https://api.resend.com',
    }),
  },
})

export default mailConfig

declare module '@adonisjs/mail/types' {
  export interface MailersList extends InferMailers<typeof mailConfig> {}
}
