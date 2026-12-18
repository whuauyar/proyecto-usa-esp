import type { MailTransportContract, NodeMailerMessage } from '@adonisjs/mail/types'

type Address = { email: string; name?: string }

/** Acepta 'a@b.com', 'Nombre <a@b.com>', { address, name } o listas de ellos */
export function toAddresses(value: unknown): Address[] {
  if (!value) return []
  if (Array.isArray(value)) return value.flatMap(toAddresses)
  if (typeof value === 'object') {
    const v = value as { address?: string; name?: string }
    return v.address ? [{ email: v.address, ...(v.name ? { name: v.name } : {}) }] : []
  }
  return String(value)
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = part.match(/^\s*"?([^"<]*)"?\s*<([^>]+)>\s*$/)
      return match
        ? { email: match[2].trim(), ...(match[1].trim() ? { name: match[1].trim() } : {}) }
        : { email: part }
    })
}

/** Adjuntos de nodemailer → { name, content (base64) } de Brevo */
function brevoAttachments(list: unknown): { name: string; content: string }[] {
  if (!Array.isArray(list)) return []
  return list.map((a: { filename?: string; content?: unknown; encoding?: string }, i) => {
    const content = Buffer.isBuffer(a.content)
      ? a.content.toString('base64')
      : a.encoding === 'base64'
        ? String(a.content ?? '')
        : Buffer.from(String(a.content ?? '')).toString('base64')
    return { name: a.filename || `attachment-${i + 1}`, content }
  })
}

/**
 * Brevo (API HTTP v3, /smtp/email). Útil en planes de Railway sin SMTP saliente (Free, Trial, Hobby).
 * Brevo permite enviar desde un remitente individual verificado (p. ej. un Gmail) sin dominio propio.
 */
export class BrevoTransport implements MailTransportContract {
  constructor(
    private apiKey: string,
    private endpoint = 'https://api.brevo.com/v3/smtp/email'
  ) {}

  async send(message: NodeMailerMessage) {
    if (!this.apiKey) throw new Error('Brevo: falta BREVO_API_KEY')
    const [sender] = toAddresses(message.from)
    if (!sender) throw new Error('Brevo: falta el remitente (MAIL_FROM_ADDRESS)')
    const to = toAddresses(message.to)
    const [replyTo] = toAddresses(message.replyTo)
    const attachments = brevoAttachments(message.attachments)
    const body = {
      sender,
      to,
      ...(toAddresses(message.cc).length ? { cc: toAddresses(message.cc) } : {}),
      ...(toAddresses(message.bcc).length ? { bcc: toAddresses(message.bcc) } : {}),
      ...(replyTo ? { replyTo } : {}),
      subject: String(message.subject ?? ''),
      ...(typeof message.html === 'string' ? { htmlContent: message.html } : {}),
      ...(typeof message.text === 'string' ? { textContent: message.text } : {}),
      ...(attachments.length ? { attachment: attachments } : {}),
    }
    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        'api-key': this.apiKey,
        'content-type': 'application/json',
        'accept': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    })
    const data = (await response.json().catch(() => ({}))) as {
      messageId?: string
      message?: string
      code?: string
    }
    if (!response.ok) {
      throw new Error(
        `Brevo ${response.status}: ${data.message ?? data.code ?? response.statusText}`
      )
    }
    return {
      messageId: data.messageId ?? '',
      envelope: { from: sender.email, to: to.map((a) => a.email) },
      original: data,
    } as any
  }
}

/** MAIL_MAILER=log: no envía; registra destinatario y asunto (nunca el contenido, puede llevar enlaces) */
export class LogTransport implements MailTransportContract {
  constructor(private log: (data: Record<string, unknown>, msg: string) => void) {}

  async send(message: NodeMailerMessage) {
    const to = toAddresses(message.to).map((a) => a.email)
    this.log({ to, subject: message.subject }, 'Correo no enviado (MAIL_MAILER=log)')
    return { messageId: `log-${Date.now()}`, envelope: { from: '', to }, original: null } as any
  }
}
