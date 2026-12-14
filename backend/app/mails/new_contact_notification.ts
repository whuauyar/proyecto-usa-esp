import { BaseMail } from '@adonisjs/mail'
import { DateTime } from 'luxon'
import env from '#start/env'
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
    newMessage: 'Nuevo mensaje',
    intro: 'Alguien te escribió desde la página pública de tu empresa.',
    source: 'Origen',
    sources: { quote_form: 'Formulario «Pide tu cotización»', chat_widget: 'Panel de mensajes' },
    name: 'Nombre',
    email: 'Correo',
    phone: 'Teléfono',
    interest: 'Servicio de interés',
    subject: 'Asunto',
    message: 'Mensaje',
    date: 'Fecha',
    open: 'Abrir en el panel',
    reply: 'Responder por correo',
    whatsapp: 'Responder por WhatsApp',
    replyHint: 'Si respondes a este correo, la respuesta le llega directamente a {name}.',
    greeting: (company: string, name: string) => `Hola ${name}, le escribimos de ${company} por su consulta.`,
    dateFormat: 'dd/MM/yyyy HH:mm ZZZZ',
    locale: 'es',
  },
  en: {
    newMessage: 'New message',
    intro: 'Someone wrote to you from your company public page.',
    source: 'Source',
    sources: { quote_form: '“Get a quote” form', chat_widget: 'Message panel' },
    name: 'Name',
    email: 'Email',
    phone: 'Phone',
    interest: 'Service of interest',
    subject: 'Subject',
    message: 'Message',
    date: 'Date',
    open: 'Open in dashboard',
    reply: 'Reply by email',
    whatsapp: 'Reply on WhatsApp',
    replyHint: 'If you reply to this email, the answer goes straight to {name}.',
    greeting: (company: string, name: string) => `Hi ${name}, this is ${company} following up on your request.`,
    dateFormat: 'MM/dd/yyyy h:mm a ZZZZ',
    locale: 'en',
  },
}

/** Enlace al contacto en el panel de la empresa */
export function contactPanelUrl(contact: ContactRequest) {
  const base = (env.get('FRONTEND_URL') ?? env.get('APP_URL')).replace(/\/$/, '')
  return `${base}/contacts?id=${contact.id}`
}

/**
 * Aviso a la empresa de un nuevo mensaje ("Pide tu cotización" o panel de mensajes).
 * Asunto: "[Empresa] Nuevo mensaje: {asunto o servicio}"; reply-to = el visitante.
 */
export default class NewContactNotification extends BaseMail {
  constructor(
    private company: Company,
    private contact: ContactRequest,
    private recipients: string[]
  ) {
    super()
  }

  prepare() {
    const l = LABELS[this.company.defaultLocale === 'es' ? 'es' : 'en']
    const c = this.contact
    const color = this.company.primaryColor || '#1F5C99'
    const topic = c.subject || c.interest || c.name
    const when = (c.createdAt ?? DateTime.now())
      .setZone(this.company.timezone || 'America/New_York')
      .setLocale(l.locale)
      .toFormat(l.dateFormat)
    const panel = contactPanelUrl(c)
    const wa = c.phone ? waLink(c.phone, l.greeting(this.company.name, c.name)) : null

    const fields: Array<[string, string | null, string?]> = [
      [l.source, l.sources[c.source] ?? c.source],
      [l.name, c.name],
      [l.email, c.email, `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`],
      [l.phone, c.phone, c.phone ? `<a href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}">${esc(c.phone)}</a>` : undefined],
      [l.interest, c.interest],
      [l.subject, c.subject],
      [l.date, when],
    ]
    const rows = fields
      .filter(([, value]) => value)
      .map(
        ([label, value, html]) =>
          `<tr><td style="padding:6px 12px 6px 0;color:#64748b;vertical-align:top;white-space:nowrap">${esc(label)}</td><td style="padding:6px 0">${html ?? esc(value)}</td></tr>`
      )
      .join('')
    const button = (href: string, bg: string, text: string) =>
      `<a href="${esc(href)}" style="display:inline-block;background:${esc(bg)};color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:bold;margin:0 8px 8px 0">${esc(text)}</a>`

    for (const to of this.recipients) this.message.to(to)
    this.message
      .replyTo(c.email, c.name)
      .subject(`[${this.company.name}] ${l.newMessage}: ${topic}`)
      .html(
        `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<div style="max-width:560px;margin:0 auto;padding:24px">
  <div style="background:${esc(color)};color:#fff;padding:16px 20px;border-radius:12px 12px 0 0">
    <div style="font-size:18px;font-weight:bold">${esc(this.company.name)}</div>
    <div style="font-size:13px;opacity:.85">${esc(l.newMessage)} · ${esc(l.sources[c.source] ?? c.source)}</div>
  </div>
  <div style="background:#fff;padding:20px;border-radius:0 0 12px 12px">
    <p style="margin-top:0">${esc(l.intro)}</p>
    <table style="border-collapse:collapse;font-size:14px">${rows}</table>
    <div style="margin:16px 0;padding:12px 14px;background:#f8fafc;border-left:4px solid ${esc(color)};border-radius:6px;font-size:14px;line-height:1.5">
      <div style="color:#64748b;font-size:12px;margin-bottom:4px">${esc(l.message)}</div>
      ${esc(c.message).replace(/\n/g, '<br>')}
    </div>
    <p style="margin:20px 0 8px">
      ${button(panel, color, l.open)}${button(`mailto:${c.email}`, '#334155', l.reply)}${wa ? button(wa, '#25D366', l.whatsapp) : ''}
    </p>
    <p style="color:#64748b;font-size:12px;margin-bottom:0">${esc(l.replyHint.replace('{name}', c.name))}</p>
  </div>
</div></body></html>`
      )
      .text(
        [
          `${this.company.name} · ${l.newMessage}`,
          l.intro,
          '',
          ...fields.filter(([, v]) => v).map(([label, value]) => `${label}: ${value}`),
          '',
          `${l.message}:`,
          c.message,
          '',
          `${l.open}: ${panel}`,
          wa ? `${l.whatsapp}: ${wa}` : null,
          '',
          l.replyHint.replace('{name}', c.name),
        ]
          .filter((x) => x !== null)
          .join('\n')
      )
  }
}
