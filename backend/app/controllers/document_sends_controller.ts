import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import DocumentSend from '#models/document_send'
import DocumentLink from '#models/document_link'
import Company from '#models/company'
import Estimate from '#models/estimate'
import Invoice from '#models/invoice'
import Contract from '#models/contract'
import Receipt from '#models/receipt'
import User from '#models/user'
import AppError from '#exceptions/app_error'
import { findForTenant, forTenant } from '#helpers/tenant'
import {
  docCustomerName,
  docCustomerPhone,
  docFileName,
  docLabel,
  docTotal,
  groupByCustomer,
  hashToken,
  loadDocuments,
  prepareWhatsApp,
  renderPdf,
  sendByEmail,
  templatesFor,
  toE164Digits,
} from '#services/document_delivery'
import { companyMailAvailability } from '#services/company_mailer'
import { attachment } from '#services/estimate_numbering'
import {
  sendEmailValidator,
  sendHistoryValidator,
  sendSetupValidator,
  sendWhatsAppValidator,
} from '#validators/document_send'

/**
 * Enviar presupuestos, invoices, contratos y recibos por correo (PDF adjuntos, un correo por cliente)
 * o por WhatsApp (click-to-chat con enlaces públicos al PDF), e historial de envíos.
 */
export default class DocumentSendsController {
  /** POST /document-sends/setup { type, ids } → datos para los diálogos */
  async setup(ctx: HttpContext) {
    const { type, ids } = await ctx.request.validateUsing(sendSetupValidator)
    const docs = await loadDocuments(type, ctx.tenant.companyId, ids)
    const { groups, skipped } = groupByCustomer(docs)
    return {
      data: {
        mail: await companyMailAvailability(ctx.tenant.companyId),
        templates: await templatesFor(ctx.tenant.company, type),
        groups: groups.map((g) => ({
          customerId: g.customerId,
          customerName: docCustomerName(g.docs[0]),
          email: g.customer?.email ?? null,
          phone: docCustomerPhone(g.docs[0]),
          phoneValid: Boolean(toE164Digits(docCustomerPhone(g.docs[0]))),
          documents: g.docs.map((d) => ({
            id: d.id,
            label: docLabel(type, d),
            total: docTotal(type, d),
            status: d.status,
          })),
        })),
        skipped: skipped.map((d) => ({ id: d.id, label: docLabel(type, d), reason: 'void' })),
      },
    }
  }

  /** POST /document-sends/email */
  async email(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(sendEmailValidator)
    const docs = await loadDocuments(payload.type, ctx.tenant.companyId, payload.ids)
    const result = await sendByEmail({
      type: payload.type,
      company: ctx.tenant.company,
      userId: ctx.auth.getUserOrFail().id,
      docs,
      recipients: payload.recipients.map((r) => ({ ...r, customerId: r.customerId ?? null })),
      cc: payload.cc ? payload.cc.split(', ').filter(Boolean) : [],
      subject: payload.subject,
      body: payload.body,
    })
    return { data: result }
  }

  /** POST /document-sends/whatsapp */
  async whatsapp(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(sendWhatsAppValidator)
    const docs = await loadDocuments(payload.type, ctx.tenant.companyId, payload.ids)
    const result = await prepareWhatsApp({
      type: payload.type,
      company: ctx.tenant.company,
      userId: ctx.auth.getUserOrFail().id,
      docs,
      phones: (payload.phones ?? []).map((p) => ({ ...p, customerId: p.customerId ?? null })),
      message: payload.message,
    })
    return { data: result }
  }

  /** GET /document-sends?type=&documentId= → envíos y enlaces públicos de un documento */
  async index(ctx: HttpContext) {
    const { type, documentId } = await ctx.request.validateUsing(sendHistoryValidator, {
      data: ctx.request.qs(),
    })
    const model = { estimate: Estimate, invoice: Invoice, contract: Contract, receipt: Receipt }[type]
    await findForTenant(model as typeof Estimate, ctx, documentId)
    const sends = await forTenant(DocumentSend.query(), ctx)
      .where('document_type', type)
      .whereRaw('document_ids @> ?::jsonb', [JSON.stringify([documentId])])
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')
      .limit(100)
    const userIds = [...new Set(sends.map((s) => s.userId).filter((v): v is number => v !== null))]
    const users = userIds.length ? await User.query().whereIn('id', userIds) : []
    const names = new Map(users.map((u) => [u.id, u.fullName || u.email]))
    const links = await forTenant(DocumentLink.query(), ctx)
      .where('document_type', type)
      .where('document_id', documentId)
      .orderBy('created_at', 'desc')
      .limit(50)
    const now = DateTime.now()
    return {
      data: {
        sends: sends.map((s) => ({
          id: s.id,
          channel: s.channel,
          status: s.status,
          recipients: s.recipients,
          cc: s.cc,
          subject: s.subject,
          error: s.error,
          documentIds: s.documentIds,
          user: s.userId ? (names.get(s.userId) ?? null) : null,
          createdAt: s.createdAt,
        })),
        links: links.map((l) => ({
          id: l.id,
          createdAt: l.createdAt,
          expiresAt: l.expiresAt,
          revokedAt: l.revokedAt,
          active: !l.revokedAt && l.expiresAt > now,
        })),
      },
    }
  }

  /** POST /document-links/:id/revoke */
  async revokeLink(ctx: HttpContext) {
    const link = await findForTenant(DocumentLink, ctx, ctx.params.id)
    if (!link.revokedAt) {
      link.revokedAt = DateTime.now()
      await link.save()
    }
    return { data: { id: link.id, revokedAt: link.revokedAt } }
  }

  /**
   * GET /public/documents/:token → PDF de solo lectura (sin login).
   * 404 si el token no existe, está revocado o el documento ya no es de esa empresa; 410 si caducó.
   */
  async publicPdf({ params, response }: HttpContext) {
    const token = String(params.token ?? '')
    if (!/^[\w-]{20,100}$/.test(token)) throw new AppError('E_ROW_NOT_FOUND', 404)
    const link = await DocumentLink.query().where('token_hash', hashToken(token)).first()
    if (!link || link.revokedAt) throw new AppError('E_ROW_NOT_FOUND', 404)
    if (link.expiresAt <= DateTime.now()) throw new AppError('E_LINK_EXPIRED', 410)

    const company = await Company.find(link.companyId)
    if (!company) throw new AppError('E_ROW_NOT_FOUND', 404)
    const docs = await loadDocuments(link.documentType, company.id, [link.documentId]).catch(
      () => null
    )
    if (!docs || docs[0].status === 'void') throw new AppError('E_ROW_NOT_FOUND', 404)

    const pdf = await renderPdf(link.documentType, company, docs[0])
    response.header('Content-Type', 'application/pdf')
    response.header(
      'Content-Disposition',
      attachment(docFileName(link.documentType, docs[0]), true)
    )
    response.header('Cache-Control', 'private, no-store')
    response.header('X-Robots-Tag', 'noindex')
    return response.send(pdf)
  }
}
