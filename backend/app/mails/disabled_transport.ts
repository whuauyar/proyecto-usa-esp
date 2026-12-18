import type { MailTransportContract, NodeMailerMessage } from '@adonisjs/mail/types'

/**
 * MAIL_MAILER=none: no envía nada. Lanza un error claro que contact_notifier guarda
 * en el contacto (notify_error), así el formulario funciona y el admin ve por qué no llegó el aviso.
 */
export class DisabledTransport implements MailTransportContract {
  async send(_message: NodeMailerMessage): Promise<never> {
    throw new Error('Correo no configurado: faltan SMTP_HOST, SMTP_USER y SMTP_PASSWORD (o BREVO_API_KEY / RESEND_API_KEY)')
  }
}
