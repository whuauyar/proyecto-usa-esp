import env from '#start/env'
import app from '@adonisjs/core/services/app'
import { defineConfig, transports } from '@adonisjs/mail'
import { FileTransport } from '#mails/file_transport'
import { DisabledTransport } from '#mails/disabled_transport'

/** Sin MAIL_MAILER: resend si hay clave; si no, 'file' (desarrollo) o 'none' (producción) */
const defaultMailer =
  env.get('MAIL_MAILER') ??
  (env.get('RESEND_API_KEY') ? 'resend' : app.inProduction ? 'none' : 'file')

/**
 * MAIL_MAILER=file   → desarrollo: los correos quedan en backend/tmp/mails
 * MAIL_MAILER=smtp   → envío real por SMTP (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD)
 * MAIL_MAILER=resend → producción: API HTTP de Resend (RESEND_API_KEY)
 * MAIL_MAILER=none   → no envía (el contacto queda guardado con el motivo)
 */
const mailConfig = defineConfig({
  default: defaultMailer,
  from: {
    address: env.get('MAIL_FROM_ADDRESS') ?? 'no-reply@example.com',
    name: env.get('MAIL_FROM_NAME') ?? 'Proyecto USA-ESP',
  },
  mailers: {
    file: () => new FileTransport(app.tmpPath('mails')),
    none: () => new DisabledTransport(),
    smtp: transports.smtp({
      host: env.get('SMTP_HOST') ?? 'localhost',
      port: env.get('SMTP_PORT') ?? 587,
      // 465 = TLS directo; 587 = STARTTLS
      secure: (env.get('SMTP_PORT') ?? 587) === 465,
      ...(env.get('SMTP_USER')
        ? {
            auth: {
              type: 'login' as const,
              user: env.get('SMTP_USER')!,
              pass: env.get('SMTP_PASSWORD') ?? '',
            },
          }
        : {}),
    }),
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
