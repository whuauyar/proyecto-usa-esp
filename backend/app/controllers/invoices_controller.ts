import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import Invoice from '#models/invoice'
import type { InvoiceStatus } from '#models/invoice'
import Estimate from '#models/estimate'
import AppError from '#exceptions/app_error'
import { findForTenant, forTenant } from '#helpers/tenant'
import { invoiceJson } from '#serializers/business'
import { invoiceStatusValidator, updateInvoiceValidator } from '#validators/business'
import { replaceLines } from '#services/line_writer'
import { renderInvoicePdf } from '#services/pdf_service'
import { requestLocale, t } from '#i18n/index'

const TRANSITIONS: Record<InvoiceStatus, InvoiceStatus[]> = {
  draft: ['issued', 'void'],
  issued: ['paid', 'void'],
  paid: ['issued'],
  void: [],
}

/**
 * Si el presupuesto ya no tiene ningún invoice activo, vuelve a 'approved'
 * para poder facturarlo de nuevo.
 */
async function releaseEstimate(invoice: Invoice) {
  if (!invoice.estimateId) return
  const active = await Invoice.query()
    .where('estimate_id', invoice.estimateId)
    .whereNot('status', 'void')
    .whereNot('id', invoice.id)
    .first()
  if (!active) {
    await Estimate.query()
      .where('id', invoice.estimateId)
      .where('status', 'invoiced')
      .update({ status: 'approved' })
  }
}

export default class InvoicesController {
  private async load(ctx: HttpContext) {
    const invoice = await findForTenant(Invoice, ctx, ctx.params.id)
    await invoice.load('lines')
    await invoice.load('customer')
    await invoice.load('job')
    await invoice.load('estimate')
    return invoice
  }

  async index(ctx: HttpContext) {
    const { status, jobId, customerId } = ctx.request.qs()
    const query = forTenant(Invoice.query(), ctx)
      .preload('customer')
      .preload('job')
      .preload('estimate')
      .orderBy('number', 'desc')
    if (status) query.where('status', status)
    if (jobId) query.where('job_id', jobId)
    if (customerId) query.where('customer_id', customerId)
    return { data: (await query).map(invoiceJson) }
  }

  async show(ctx: HttpContext) {
    return { data: invoiceJson(await this.load(ctx)) }
  }

  /** Solo en borrador: fechas, textos y líneas */
  async update(ctx: HttpContext) {
    const invoice = await findForTenant(Invoice, ctx, ctx.params.id)
    if (invoice.status !== 'draft') throw new AppError('E_INVOICE_LOCKED', 409)
    const { lines, ...payload } = await ctx.request.validateUsing(updateInvoiceValidator)
    await db.transaction(async (trx) => {
      invoice.useTransaction(trx)
      invoice.merge(payload)
      if (lines) invoice.merge(await replaceLines('invoice', invoice.id, lines, trx))
      await invoice.save()
    })
    return { data: invoiceJson(await this.load(ctx)) }
  }

  async status(ctx: HttpContext) {
    const invoice = await findForTenant(Invoice, ctx, ctx.params.id)
    const { status } = await ctx.request.validateUsing(invoiceStatusValidator)
    if (status !== invoice.status && !TRANSITIONS[invoice.status].includes(status)) {
      throw new AppError('E_INVALID_STATUS_CHANGE', 409)
    }
    invoice.status = status
    invoice.paidAt = status === 'paid' ? DateTime.now() : null
    await invoice.save()
    if (status === 'void') await releaseEstimate(invoice)
    return { data: invoiceJson(await this.load(ctx)) }
  }

  /** Solo borradores; el presupuesto vuelve a 'approved' */
  async destroy(ctx: HttpContext) {
    const invoice = await findForTenant(Invoice, ctx, ctx.params.id)
    if (invoice.status !== 'draft') throw new AppError('E_INVOICE_LOCKED', 409)
    await releaseEstimate(invoice)
    await invoice.delete()
    return { message: t(requestLocale(ctx), 'DELETED') }
  }

  async pdf(ctx: HttpContext) {
    const invoice = await this.load(ctx)
    const pdf = await renderInvoicePdf(ctx.tenant.company, invoice)
    ctx.response.header('Content-Type', 'application/pdf')
    ctx.response.header('Content-Disposition', `inline; filename="invoice-${invoice.number}.pdf"`)
    return ctx.response.send(pdf)
  }
}
