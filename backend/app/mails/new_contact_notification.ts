import { BaseMail } from '@adonisjs/mail'
import type Company from '#models/company'
import type ContactRequest from '#models/contact_request'

const esc = (value: string | null | undefined) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** wa.me usa solo dígitos; los números de 10 dígitos se tratan como EE. UU. (+1) */
export function waLink(phone: string, text?: string) {
  let digits = phone.replace(/\D/g, '')
  if (digits.length === 10) digits = `1${digits}`
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

const LABELS = {
  es: {
    subject: (name: string) => `Nuevo contacto desde tu página: ${name}`,
    intro: 'Alguien te escribió desde la página pública de tu empresa.',
    name: 'Nombre',
    email: 'Correo',
    phone: 'Teléfono',
    interest: 'Interés',
    subjectLabel: 'Asunto',
    source: 'Origen',
    sources: { quote_form: 'Formulario «Pide tu cotización»', chat_widget: 'Panel de mensajes' },
    message: 'Mensaje',
    whatsapp: 'Responder por WhatsApp',
    reply: 'Responder por correo',
    panel: 'Gestiona tus contactos en el panel → Contactos.',
    greeting: (company: string, name: string) => `Hola ${name}, le escribimos de ${company} por su consulta.`,
  },
  en: {
    subject: (name: string) => `New contact from your page: ${name}`,
    intro: 'Someone wrote to you from your company public page.',
    name: 'Name',
    email: 'Email',
    phone: 'Phone',
    interest: 'Interest',
    subjectLabel: 'Subject',
    source: 'Source',
    sources: { quote_form: '“Get a quote” form', chat_widget: 'Message panel' },
    message: 'Message',
    whatsapp: 'Reply on WhatsApp',
    reply: 'Reply by email',
    panel: 'Manage your contacts in the dashboard → Contacts.',
    greeting: (company: string, name: string) => `Hi ${name}, this is ${company} following up on your request.`,
  },
}

/**
 * Aviso a la empresa de un nuevo contacto. Se envía en segundo plano
 * (mail.sendLater): si falla, el contacto ya quedó guardado.
 */
export default class NewContactNotification extends BaseMail {
  constructor(
    private company: Company,
    private contact: ContactRequest,
    private to: string
  ) {
    super()
  }

  prepare() {
    const l = LABELS[this.company.defaultLocale === 'es' ? 'es' : 'en']
    const c = this.contact
    const color = this.company.primaryColor || '#1F5C99'
    const row = (label: string, value: string | null) =>
      value
        ? `<tr><td style="padding:6px 12px 6px 0;color:#64748b;vertical-align:top">${esc(label)}</td><td style="padding:6px 0">${value}</td></tr>`
        : ''
    const wa = c.phone ? waLink(c.phone, l.greeting(this.company.name, c.name)) : null

    this.message
      .to(this.to)
      .replyTo(c.email, c.name)
      .subject(c.subject ? `${l.subject(c.name)} · ${c.subject}` : l.subject(c.name))
      .html(
        `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<div style="max-width:560px;margin:0 auto;padding:24px">
  <div style="background:${esc(color)};color:#fff;padding:16px 20px;border-radius:12px 12px 0 0;font-size:18px;font-weight:bold">${esc(this.company.name)}</div>
  <div style="background:#fff;padding:20px;border-radius:0 0 12px 12px">
    <p style="margin-top:0">${esc(l.intro)}</p>
    <table style="border-collapse:collapse;font-size:14px">
      ${row(l.name, esc(c.name))}
      ${row(l.email, `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`)}
      ${row(l.phone, c.phone ? esc(c.phone) : null)}
      ${row(l.source, esc(l.sources[c.source] ?? c.source))}
      ${row(l.subjectLabel, c.subject ? esc(c.subject) : null)}
      ${row(l.interest, c.interest ? esc(c.interest) : null)}
      ${row(l.message, esc(c.message).replace(/\n/g, '<br>'))}
    </table>
    <p style="margin:20px 0 8px">
      ${wa ? `<a href="${esc(wa)}" style="display:inline-block;background:#25D366;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:bold;margin:0 8px 8px 0">${esc(l.whatsapp)}</a>` : ''}
      <a href="mailto:${esc(c.email)}" style="display:inline-block;background:${esc(color)};color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:bold">${esc(l.reply)}</a>
    </p>
    <p style="color:#64748b;font-size:12px;margin-bottom:0">${esc(l.panel)}</p>
  </div>
</div></body></html>`
      )
      .text(
        [
          l.intro,
          '',
          `${l.name}: ${c.name}`,
          `${l.email}: ${c.email}`,
          c.phone ? `${l.phone}: ${c.phone}` : null,
          `${l.source}: ${l.sources[c.source] ?? c.source}`,
          c.subject ? `${l.subjectLabel}: ${c.subject}` : null,
          c.interest ? `${l.interest}: ${c.interest}` : null,
          '',
          c.message,
          '',
          wa ? `${l.whatsapp}: ${wa}` : null,
        ]
          .filter((x) => x !== null)
          .join('\n')
      )
  }
}
