import { createHash, randomBytes } from 'node:crypto'
import { DateTime } from 'luxon'
import mail from '@adonisjs/mail/services/main'
import logger from '@adonisjs/core/services/logger'
import { BaseMail } from '@adonisjs/mail'
import type Company from '#models/company'
import type Customer from '#models/customer'
import Estimate from '#models/estimate'
import Invoice from '#models/invoice'
import Contract from '#models/contract'
import Receipt from '#models/receipt'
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
import { renderContractPdf } from '#services/contract_pdf'
import { renderReceiptPdf } from '#services/receipt_pdf'
import {
  contractFileName,
  contractLabel,
  nextContractNumber,
  snapshotOnIssue,
} from '#services/contract_service'
import { receiptFileName, receiptLabel } from '#services/receipt_service'
import { splitEmails } from '#validators/rules/notification'
import { defaultFromAddress } from '#config/mail'

export type Doc = Estimate | Invoice | Contract | Receipt
type Locale = 'en' | 'es'

export const LINK_TTL_DAYS = 30
export const MAX_DOCUMENTS = 50

const money = (value: number) =>
  `$${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const companyLocale = (company: Company): Locale =>
  company.defaultLocale === 'es' ? 'es' : 'en'

/* ───────────── Plantillas ───────────── */

const NOUN: Record<Locale, Record<SendableType, [string, string]>> = {
  en: {
    estimate: ['invoice', 'invoices'],
    invoice: ['invoice', 'invoices'],
    contract: ['contract', 'contracts'],
    receipt: ['receipt', 'receipts'],
  },
  es: {
    estimate: ['invoice', 'invoices'],
    invoice: ['invoice', 'invoices'],
    contract: ['contrato', 'contratos'],
    receipt: ['recibo', 'recibos'],
  },
}

/** Pre-contrato y contrato comparten tipo de envío pero no nombre */
const PRE_CONTRACT_NOUN: Record<Locale, [string, string]> = {
  en: ['pre-contract', 'pre-contracts'],
  es: ['pre-contrato', 'pre-contratos'],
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
  // Los textos de envío editables existen para presupuestos/invoices; contratos y recibos usan los de por defecto
  const rows = !['estimate', 'invoice'].includes(type)
    ? []
    : await CompanyDocumentText.query()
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

export function docLabel(type: SendableType, doc: Doc) {
  switch (type) {
    case 'estimate':
      return `#${estimateLabel(doc as Estimate)}`
    case 'invoice':
      return `#${(doc as Invoice).number}`
    case 'contract':
      return contractLabel(doc as Contract)
    case 'receipt':
      return receiptLabel(doc as Receipt)
  }
}

export function docFileName(type: SendableType, doc: Doc) {
  switch (type) {
    case 'estimate':
      return estimateFileName(doc as Estimate, 'pdf')
    case 'invoice':
      return `${(doc as Invoice).issueDate.toFormat('MM-dd-yyyy')}-Invoice-${(doc as Invoice).number}.pdf`
    case 'contract':
      return contractFileName(doc as Contract)
    case 'receipt':
      return receiptFileName(doc as Receipt)
  }
}

export function renderPdf(type: SendableType, company: Company, doc: Doc) {
  switch (type) {
    case 'estimate':
      return renderEstimatePdf(company, doc as Estimate)
    case 'invoice':
      return renderInvoicePdf(company, doc as Invoice)
    case 'contract':
      return renderContractPdf(company, doc as Contract)
    case 'receipt':
      return renderReceiptPdf(company, doc as Receipt)
  }
}

export function docTotal(type: SendableType, doc: Doc): number {
  switch (type) {
    case 'contract':
      return Number((doc as Contract).totalPrice ?? 0)
    case 'receipt':
      return Number((doc as Receipt).amount ?? 0)
    default:
      return Number((doc as Estimate | Invoice).total ?? 0)
  }
}

/** Nombre y teléfono del cliente: los del cliente o, si falta, los copiados en el contrato/recibo */
export const docCustomerName = (doc: Doc): string | null =>
  doc.customer?.name ??
  (doc instanceof Contract || doc instanceof Receipt ? doc.clientName : null) ??
  null
export const docCustomerPhone = (doc: Doc): string | null =>
  doc.customer?.phone || (doc instanceof Contract ? doc.clientPhone : null) || null

/** Carga los documentos de la empresa (404 si alguno no existe o es de otra empresa) */
export async function loadDocuments(type: SendableType, companyId: number, ids: number[]) {
  const unique = [...new Set(ids)]
  let docs: Doc[]
  if (type === 'contract') {
    docs = await Contract.query()
      .where('company_id', companyId)
      .whereIn('id', unique)
      .preload('payments')
      .preload('customer')
      .preload('job')
      .preload('photos')
      .orderBy('contract_date')
      .orderBy('id')
  } else if (type === 'receipt') {
    docs = await Receipt.query()
      .where('company_id', companyId)
      .whereIn('id', unique)
      .preload('customer')
      .preload('job')
      .preload('photos')
      .preload('contract')
      .orderBy('receipt_date')
      .orderBy('id')
  } else {
    const model = type === 'estimate' ? Estimate : Invoice
    docs = (await model
      .query()
      .where('company_id', companyId)
      .whereIn('id', unique)
      .preload('lines')
      .preload('customer')
      .preload('job')
      .orderBy('issue_date')
      .orderBy('id')) as Doc[]
  }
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
  const allPre =
    type === 'contract' && group.docs.every((d) => (d as Contract).kind === 'pre_contract')
  const [one, many] = allPre ? PRE_CONTRACT_NOUN[locale] : NOUN[locale][type]
  const noun = group.docs.length === 1 ? one : many
  return {
    customer: group.customer?.name ?? docCustomerName(group.docs[0]) ?? '',
    company: company.name,
    numbers: group.docs.map((d) => docLabel(type, d)).join(', '),
    total: money(group.docs.reduce((s, d) => s + docTotal(type, d), 0)),
    document: noun,
    Document: noun.charAt(0).toUpperCase() + noun.slice(1),
  }
}

/**
 * Los presupuestos en borrador sin número definitivo lo reciben al enviarse.
 * Se asigna en memoria (para el PDF) y se guarda solo si el envío sale bien.
 */
async function assignNumbers(
  type: SendableType,
  company: Company,
  docs: Doc[],
  taken: Map<number, number>
) {
  if (type === 'contract') return issueContracts(company, docs as Contract[], taken)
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

/**
 * Un contrato en borrador recibe al enviarse su número definitivo (PC-0001 / C-0001) y la
 * copia de cláusulas y contratista, como al emitirlo a mano. La clave de `taken` es el tipo.
 */
async function issueContracts(company: Company, docs: Contract[], taken: Map<number, number>) {
  for (const doc of docs) {
    if (doc.number === null) {
      const key = doc.kind === 'pre_contract' ? -1 : -2
      const next = Math.max(taken.get(key) ?? 0, await nextContractNumber(doc.companyId, doc.kind))
      doc.number = next
      taken.set(key, next + 1)
    }
    if (!doc.clauses) await snapshotOnIssue(doc, company)
  }
}

/** Contratos en borrador enviados por correo: quedan emitidos y como enviados */
async function markContractsSent(docs: Contract[]) {
  for (const doc of docs) {
    if (doc.status === 'draft') doc.status = 'sent'
    if (doc.$isDirty) await doc.save()
  }
}

/** Si el envío falla, nada de lo asignado en memoria se guarda */
function revertUnsaved(docs: Doc[]) {
  for (const doc of docs) {
    for (const key of Object.keys(doc.$dirty)) (doc as any)[key] = (doc.$original as any)[key]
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

/**
 * Firma con los datos reales de la empresa (nombre legal, dirección, teléfono, correo).
 * Un remitente identificable con dirección física ayuda a que los filtros no lo marquen como spam.
 */
export function companySignature(company: Company): string[] {
  const legal = company.legalName?.trim() || company.name
  return [
    legal,
    company.address?.trim(),
    company.phone?.trim(),
    splitEmails(company.email)[0] ?? splitEmails(company.notificationEmail)[0],
  ].filter((line): line is string => Boolean(line))
}

/** Añade la firma al final del texto plano, separada con "--" (convención de firmas de correo) */
function withSignature(body: string, signature: string[]) {
  return signature.length ? `${body.trimEnd()}\n\n--\n${signature.join('\n')}` : body
}

class DocumentMail extends BaseMail {
  constructor(
    private options: {
      to: string[]
      cc: string[]
      replyTo: string | null
      fromName: string
      subject: string
      body: string
      signature: string[]
      primaryColor: string
      lang: string
      attachments: { filename: string; content: Buffer }[]
    }
  ) {
    super()
  }

  prepare() {
    const o = this.options
    // Nombre visible = la empresa que envía (no el MAIL_FROM_NAME global); la dirección es la cuenta SMTP
    const from = defaultFromAddress()
    if (from) this.message.from(from, o.fromName)
    this.message.to(o.to.join(', ')).subject(o.subject).text(withSignature(o.body, o.signature))
    if (o.cc.length) this.message.cc(o.cc.join(', '))
    // Reply-To solo si es otra dirección: uno igual al remitente no aporta y algunos filtros lo miran
    if (o.replyTo && o.replyTo.toLowerCase() !== from?.toLowerCase())
      this.message.replyTo(o.replyTo)
    const paragraphs = esc(o.body.trimEnd()).replace(/\n/g, '<br>')
    const footer = o.signature.length
      ? `<hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0 12px"><p style="margin:0;font-size:13px;color:#475569">${o.signature
          .map((line, i) =>
            i === 0
              ? `<strong style="color:${esc(o.primaryColor)}">${esc(line)}</strong>`
              : esc(line)
          )
          .join('<br>')}</p>`
      : ''
    this.message.html(
      `<!doctype html><html lang="${esc(o.lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(o.subject)}</title></head>` +
        `<body style="margin:0;padding:24px;background:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#0f172a;line-height:1.5">` +
        `<div style="max-width:600px;margin:0 auto"><p style="margin:0">${paragraphs}</p>${footer}</div></body></html>`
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

    await assignNumbers(type, company, group.docs, taken)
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
          signature: companySignature(company),
          primaryColor: company.primaryColor || '#1F5C99',
          lang: templates.locale,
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
    else if (status === 'sent' && type === 'contract')
      await markContractsSent(group.docs as Contract[])
    else if (type === 'estimate' || type === 'contract') {
      // El envío falló: el número asignado en memoria no se guarda
      revertUnsaved(group.docs)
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
      customerName: docCustomerName(group.docs[0]),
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
  const taken = new Map<number, number>()

  const plan = groups.map((group) => {
    const given = opts.phones.find((p) => (p.customerId ?? null) === group.customerId)
    const digits = toE164Digits(given?.phone || docCustomerPhone(group.docs[0]))
    if (!digits) throw new AppError('E_PHONE_REQUIRED', 422)
    return { group, given, digits }
  })

  for (const { group, given, digits } of plan) {
    if (given?.saveToCustomer && group.customer && !group.customer.phone) {
      group.customer.phone = `+${digits}`
      await group.customer.save()
    }

    // El cliente verá el PDF por el enlace: un contrato en borrador se emite (número y cláusulas)
    if (type === 'contract') {
      await issueContracts(company, group.docs as Contract[], taken)
      for (const doc of group.docs) if (doc.$isDirty) await doc.save()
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
      customerName: docCustomerName(group.docs[0]),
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
