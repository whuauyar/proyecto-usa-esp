import { createHash, randomBytes } from 'node:crypto'
import { DateTime } from 'luxon'
import mail from '@adonisjs/mail/services/main'
import logger from '@adonisjs/core/services/logger'
import { BaseMail } from '@adonisjs/mail'
import type Company from '#models/company'
import type Customer from '#models/customer'
import Estimate from '#models/estimate'
import Invoice from '#models/invoice'
import CompanyDocumentText from '#models/company_document_text'
import DocumentSend from '#models/document_send'
import type { SendableType } from '#models/document_send'
import DocumentLink from '#models/document_link'
import AppError from '#exceptions/app_error'
import { emailDeliveryStatus } from '#controllers/admin/email_delivery_controller'
import { frontendUrl } from '#mails/password_reset_mail'
import { estimateFileName, estimateLabel } from '#services/estimate_numbering'
import { nextEstimateNumber } from '#services/invoice_service'
import { renderEstimatePdf, renderInvoicePdf } from '#services/pdf_service'
import { splitEmails } from '#validators/rules/notification'

export type Doc = Estimate | Invoice
type Locale = 'en' | 'es'

export const LINK_TTL_DAYS = 30
export const MAX_DOCUMENTS = 50

const money = (value: number) =>
  `$${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const companyLocale = (company: Company): Locale =>
  company.defaultLocale === 'es' ? 'es' : 'en'

/* ───────────── Plantillas ───────────── */

const NOUN: Record<Locale, Record<SendableType, [string, string]>> = {
  en: { estimate: ['estimate', 'estimates'], invoice: ['invoice', 'invoices'] },
  es: { estimate: ['presupuesto', 'presupuestos'], invoice: ['invoice', 'invoices'] },
}

/** Textos por defecto; la empresa los cambia en Textos (claves email_subject, email_body, whatsapp_body) */
export const DEFAULT_TEMPLATES: Record<
  Locale,
  Record<'email_subject' | 'email_body' | 'whatsapp_body', string>
> = {
  en: {
    email_subject: '{Document} {numbers} – {company}',
    email_body:
      'Hello {customer},\n\nPlease find attached {document} {numbers} for a total of {total}.\n\nIf you have any questions, just reply to this email.\n\nThank you,\n{company}',
    whatsapp_body:
      'Hello {customer}, this is {company}. Here is {document} {numbers} for a total of {total}:\n{links}',
  },
  es: {
    email_subject: '{Document} {numbers} – {company}',
    email_body:
      'Hola {customer}:\n\nLe adjuntamos {document} {numbers} por un total de {total}.\n\nSi tiene alguna pregunta, responda a este correo.\n\nGracias,\n{company}',
    whatsapp_body:
      'Hola {customer}, le escribe {company}. Aquí tiene {document} {numbers} por un total de {total}:\n{links}',
  },
}

export async function templatesFor(company: Company, type: SendableType) {
  const locale = companyLocale(company)
  const rows = await CompanyDocumentText.query()
    .where('company_id', company.id)
    .where('document_type', type)
    .where('locale', locale)
    .whereIn('key', ['email_subject', 'email_body', 'whatsapp_body'])
  const saved = Object.fromEntries(rows.map((r) => [r.key, r.content]))
  const d = DEFAULT_TEMPLATES[locale]
  return {
    locale,
    emailSubject: saved.email_subject ?? d.email_subject,
    emailBody: saved.email_body ?? d.email_body,
    whatsappBody: saved.whatsapp_body ?? d.whatsapp_body,
  }
}

export function fillTemplate(text: string, vars: Record<string, string>) {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? vars[key] : match))
}

/* ───────────── Documentos ───────────── */

export const docLabel = (type: SendableType, doc: Doc) =>
  type === 'estimate' ? `#${estimateLabel(doc as Estimate)}` : `#${(doc as Invoice).number}`

export function docFileName(type: SendableType, doc: Doc) {
  return type === 'estimate'
    ? estimateFileName(doc as Estimate, 'pdf')
    : `${doc.issueDate.toFormat('MM-dd-yyyy')}-Invoice-${(doc as Invoice).number}.pdf`
}

export function renderPdf(type: SendableType, company: Company, doc: Doc) {
  return type === 'estimate'
    ? renderEstimatePdf(company, doc as Estimate)
    : renderInvoicePdf(company, doc as Invoice)
}

/** Carga los documentos de la empresa (404 si alguno no existe o es de otra empresa) */
export async function loadDocuments(type: SendableType, companyId: number, ids: number[]) {
  const unique = [...new Set(ids)]
  const model = type === 'estimate' ? Estimate : Invoice
  const docs = (await model
    .query()
    .where('company_id', companyId)
    .whereIn('id', unique)
    .preload('lines')
    .preload('customer')
    .preload('job')
    .orderBy('issue_date')
    .orderBy('id')) as Doc[]
  if (docs.length !== unique.length) throw new AppError('E_ROW_NOT_FOUND', 404)
  return docs
}

export type Group = { customer: Customer | null; customerId: number | null; docs: Doc[] }

/** Agrupa por cliente conservando el orden; los anulados no se envían */
export function groupByCustomer(docs: Doc[]) {
  const groups = new Map<number, Group>()
  const skipped: Doc[] = []
  for (const doc of docs) {
    if (doc.status === 'void') {
      skipped.push(doc)
      continue
    }
    const key = doc.customerId ?? 0
    if (!groups.has(key))
      groups.set(key, {
        customer: doc.customer ?? null,
        customerId: doc.customerId ?? null,
        docs: [],
      })
    groups.get(key)!.docs.push(doc)
  }
  return { groups: [...groups.values()], skipped }
}

function varsFor(type: SendableType, company: Company, group: Group, locale: Locale) {
  const [one, many] = NOUN[locale][type]
  const noun = group.docs.length === 1 ? one : many
  return {
    customer: group.customer?.name ?? '',
    company: company.name,
    numbers: group.docs.map((d) => docLabel(type, d)).join(', '),
    total: money(group.docs.reduce((s, d) => s + Number(d.total || 0), 0)),
    document: noun,
    Document: noun.charAt(0).toUpperCase() + noun.slice(1),
  }
}

/**
 * Los presupuestos en borrador sin número definitivo lo reciben al enviarse.
 * Se asigna en memoria (para el PDF) y se guarda solo si el envío sale bien.
 */
async function assignNumbers(type: SendableType, docs: Doc[], taken: Map<number, number>) {
  if (type !== 'estimate') return
  for (const doc of docs as Estimate[]) {
    if (doc.status !== 'draft' || doc.number !== null) continue
    const next = Math.max(
      taken.get(doc.jobId) ?? 0,
      await nextEstimateNumber(doc.companyId, doc.jobId)
    )
    doc.number = next
    taken.set(doc.jobId, next + 1)
  }
}

/** Tras un envío correcto: los presupuestos en borrador pasan a enviados */
export async function markEstimatesSent(docs: Estimate[]) {
  const changed: Estimate[] = []
  for (const doc of docs) {
    if (doc.status !== 'draft') continue
    if (doc.number === null) doc.number = await nextEstimateNumber(doc.companyId, doc.jobId)
    doc.status = 'sent'
    await doc.save()
    changed.push(doc)
  }
  return changed
}

/* ───────────── Correo ───────────── */

/** Se puede enviar si hay un proveedor real configurado, o en desarrollo (file/log) */
export function mailAvailability() {
  const status = emailDeliveryStatus()
  const canSend = status.configured || ['file', 'log'].includes(status.provider)
  return { canSend, provider: status.provider, missing: status.missing }
}

const esc = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

class DocumentMail extends BaseMail {
  constructor(
    private options: {
      to: string[]
      cc: string[]
      replyTo: string | null
      fromName: string
      subject: string
      body: string
      attachments: { filename: string; content: Buffer }[]
    }
  ) {
    super()
  }

  prepare() {
    const o = this.options
    this.message.to(o.to.join(', ')).subject(o.subject).text(o.body)
    if (o.cc.length) this.message.cc(o.cc.join(', '))
    if (o.replyTo) this.message.replyTo(o.replyTo)
    this.message.html(
      `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;color:#0f172a;line-height:1.5">${esc(o.body).replace(/\n/g, '<br>')}</body></html>`
    )
    for (const a of o.attachments)
      this.message.attachData(a.content, { filename: a.filename, contentType: 'application/pdf' })
  }
}

export type EmailRecipient = { customerId: number | null; to: string; saveToCustomer?: boolean }

/**
 * Un correo por cliente con todos sus PDF adjuntos. Cada envío queda en document_sends
 * (enviado o fallido con el error). Los presupuestos en borrador pasan a enviados.
 */
export async function sendByEmail(opts: {
  type: SendableType
  company: Company
  userId: number
  docs: Doc[]
  recipients: EmailRecipient[]
  cc: string[]
  subject?: string | null
  body?: string | null
}) {
  const { type, company, docs } = opts
  const availability = mailAvailability()
  if (!availability.canSend) throw new AppError('E_MAIL_NOT_CONFIGURED', 409)

  const { groups, skipped } = groupByCustomer(docs)
  const templates = await templatesFor(company, type)
  const replyTo = splitEmails(company.notificationEmail)[0] ?? splitEmails(company.email)[0] ?? null
  const taken = new Map<number, number>()
  const results = []

  // Primero se comprueba que todos los clientes tengan destinatario: no se envía nada a medias
  const plan = groups.map((group) => {
    const recipient = opts.recipients.find((r) => (r.customerId ?? null) === group.customerId)
    const to = splitEmails(recipient?.to ?? '')
    if (to.length === 0) throw new AppError('E_RECIPIENT_REQUIRED', 422)
    return { group, recipient, to }
  })

  for (const { group, recipient, to } of plan) {
    if (recipient?.saveToCustomer && group.customer && !group.customer.email) {
      group.customer.email = to[0]
      await group.customer.save()
    }

    await assignNumbers(type, group.docs, taken)
    const vars = varsFor(type, company, group, templates.locale)
    const subject = fillTemplate(opts.subject?.trim() || templates.emailSubject, vars).slice(0, 300)
    const body = fillTemplate(opts.body?.trim() || templates.emailBody, vars)

    let status: 'sent' | 'failed' = 'sent'
    let error: string | null = null
    try {
      const attachments = []
      for (const doc of group.docs) {
        attachments.push({
          filename: docFileName(type, doc),
          content: await renderPdf(type, company, doc),
        })
      }
      await mail.send(
        new DocumentMail({
          to,
          cc: opts.cc,
          replyTo,
          fromName: company.name,
          subject,
          body,
          attachments,
        })
      )
    } catch (err) {
      status = 'failed'
      error = err instanceof Error ? err.message : String(err)
      logger.error(
        { err, type, ids: group.docs.map((d) => d.id) },
        'Envío de documentos por correo fallido'
      )
    }

    if (status === 'sent' && type === 'estimate') await markEstimatesSent(group.docs as Estimate[])
    else if (type === 'estimate') {
      // El envío falló: el número asignado en memoria no se guarda
      for (const doc of group.docs as Estimate[])
        if (doc.$dirty.number !== undefined) doc.number = doc.$original.number
    }

    await DocumentSend.create({
      companyId: company.id,
      documentType: type,
      documentIds: group.docs.map((d) => d.id),
      customerId: group.customerId,
      channel: 'email',
      recipients: to,
      cc: opts.cc.length ? opts.cc : null,
      subject,
      userId: opts.userId,
      status,
      error,
    })

    results.push({
      customerId: group.customerId,
      customerName: group.customer?.name ?? null,
      to,
      documentIds: group.docs.map((d) => d.id),
      labels: group.docs.map((d) => docLabel(type, d)),
      status,
      error,
    })
  }
  return {
    results,
    skipped: skipped.map((d) => ({ id: d.id, label: docLabel(type, d), reason: 'void' })),
  }
}

/* ───────────── Enlaces públicos y WhatsApp ───────────── */

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

export async function createDocumentLink(type: SendableType, doc: Doc, userId: number | null) {
  const token = randomBytes(32).toString('base64url')
  const link = await DocumentLink.create({
    companyId: doc.companyId,
    documentType: type,
    documentId: doc.id,
    tokenHash: hashToken(token),
    expiresAt: DateTime.now().plus({ days: LINK_TTL_DAYS }),
    createdBy: userId,
  })
  return { link, url: `${frontendUrl()}/api/public/documents/${token}` }
}

/** Teléfono en formato E.164 (solo dígitos): 10 dígitos → +1 (EE. UU.); null si no es válido */
export function toE164Digits(phone: string | null | undefined) {
  if (!phone) return null
  let digits = phone.replace(/\D/g, '')
  if (!phone.trim().startsWith('+') && digits.length === 10) digits = `1${digits}`
  return digits.length >= 8 && digits.length <= 15 ? digits : null
}

export type WhatsAppPhone = { customerId: number | null; phone: string; saveToCustomer?: boolean }

/**
 * Click-to-chat (wa.me): por cliente, un mensaje con los enlaces públicos a los PDF.
 * No cambia el estado; queda registrado como 'prepared'.
 */
export async function prepareWhatsApp(opts: {
  type: SendableType
  company: Company
  userId: number
  docs: Doc[]
  phones: WhatsAppPhone[]
  message?: string | null
}) {
  const { type, company, docs } = opts
  const { groups, skipped } = groupByCustomer(docs)
  const templates = await templatesFor(company, type)
  const chats = []

  const plan = groups.map((group) => {
    const given = opts.phones.find((p) => (p.customerId ?? null) === group.customerId)
    const digits = toE164Digits(given?.phone || group.customer?.phone)
    if (!digits) throw new AppError('E_PHONE_REQUIRED', 422)
    return { group, given, digits }
  })

  for (const { group, given, digits } of plan) {
    if (given?.saveToCustomer && group.customer && !group.customer.phone) {
      group.customer.phone = `+${digits}`
      await group.customer.save()
    }

    const links = []
    for (const doc of group.docs) {
      const { url } = await createDocumentLink(type, doc, opts.userId)
      links.push(`${docLabel(type, doc)}: ${url}`)
    }
    const vars = { ...varsFor(type, company, group, templates.locale), links: links.join('\n') }
    const template = opts.message?.trim() || templates.whatsappBody
    let text = fillTemplate(template, vars)
    if (!template.includes('{links}')) text = `${text}\n${vars.links}`

    await DocumentSend.create({
      companyId: company.id,
      documentType: type,
      documentIds: group.docs.map((d) => d.id),
      customerId: group.customerId,
      channel: 'whatsapp',
      recipients: [`+${digits}`],
      cc: null,
      subject: null,
      userId: opts.userId,
      status: 'prepared',
      error: null,
    })

    chats.push({
      customerId: group.customerId,
      customerName: group.customer?.name ?? null,
      phone: `+${digits}`,
      documentIds: group.docs.map((d) => d.id),
      labels: group.docs.map((d) => docLabel(type, d)),
      text,
      url: `https://wa.me/${digits}?text=${encodeURIComponent(text)}`,
    })
  }
  return {
    chats,
    skipped: skipped.map((d) => ({ id: d.id, label: docLabel(type, d), reason: 'void' })),
  }
}
