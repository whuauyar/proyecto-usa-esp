import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { errors as vineErrors } from '@vinejs/vine'
import Estimate from '#models/estimate'
import type { EstimateStatus } from '#models/estimate'
import Job from '#models/job'
import AppError from '#exceptions/app_error'
import { findForTenant, forTenant } from '#helpers/tenant'
import { estimateJson, invoiceJson } from '#serializers/business'
import {
  createEstimateValidator,
  estimateStatusValidator,
  generateInvoiceValidator,
  updateEstimateValidator,
} from '#validators/business'
import { replaceLines } from '#services/line_writer'
import { documentDefaults } from '#services/document_defaults'
import { generateInvoiceFromEstimate, nextEstimateNumber } from '#services/invoice_service'
import { renderEstimatePdf } from '#services/pdf_service'
import { requestLocale, t } from '#i18n/index'

/** Cambios de estado manuales permitidos ('invoiced' solo al generar el invoice) */
const TRANSITIONS: Record<EstimateStatus, EstimateStatus[]> = {
  draft: ['sent', 'approved', 'rejected'],
  sent: ['draft', 'approved', 'rejected'],
  approved: ['draft', 'sent', 'rejected'],
  rejected: ['draft', 'sent'],
  invoiced: [],
}

function jobWithoutCustomer() {
  return new vineErrors.E_VALIDATION_ERROR([
    { field: 'jobId', rule: 'jobCustomer', message: 'Job without customer' },
  ])
}

function duplicateNumber() {
  return new vineErrors.E_VALIDATION_ERROR([
    { field: 'number', rule: 'unique', message: 'Duplicate number' },
  ])
}

export default class EstimatesController {
  private async load(ctx: HttpContext) {
    const estimate = await findForTenant(Estimate, ctx, ctx.params.id)
    await estimate.load('lines')
    await estimate.load('customer')
    await estimate.load('job')
    await estimate.load('invoices')
    return estimate
  }

  private async numberTaken(companyId: number, jobId: number, number: number, exceptId?: number) {
    const q = Estimate.query()
      .where('company_id', companyId)
      .where('job_id', jobId)
      .where('number', number)
    if (exceptId) q.whereNot('id', exceptId)
    return Boolean(await q.first())
  }

  async index(ctx: HttpContext) {
    const { status, jobId, customerId } = ctx.request.qs()
    const query = forTenant(Estimate.query(), ctx)
      .preload('customer')
      .preload('job')
      .orderBy('issue_date', 'desc')
      .orderBy('number', 'desc')
    if (status) query.where('status', status)
    if (jobId) query.where('job_id', jobId)
    if (customerId) query.where('customer_id', customerId)
    return { data: (await query).map(estimateJson) }
  }

  /**
   * GET /estimates/defaults?jobId= → número sugerido (máx + 1 de la obra) y textos por defecto
   */
  async defaults(ctx: HttpContext) {
    const jobId = Number(ctx.request.input('jobId'))
    const job = jobId ? await findForTenant(Job, ctx, jobId) : null
    const texts = await documentDefaults(ctx.tenant.company, 'estimate')
    return {
      data: {
        number: job ? await nextEstimateNumber(ctx.tenant.companyId, job.id) : 1,
        termsText: texts.termsText,
        reminderText: texts.reminderText,
      },
    }
  }

  async store(ctx: HttpContext) {
    const companyId = ctx.tenant.companyId
    const { lines, ...payload } = await ctx.request.validateUsing(createEstimateValidator, {
      meta: { companyId },
    })
    const job = await findForTenant(Job, ctx, payload.jobId)
    if (!job.customerId) throw jobWithoutCustomer()
    const customerId = job.customerId
    if (await this.numberTaken(companyId, job.id, payload.number)) throw duplicateNumber()

    const estimate = await db.transaction(async (trx) => {
      const created = await Estimate.create(
        { ...payload, companyId, customerId, status: payload.status ?? 'draft' },
        { client: trx }
      )
      const totals = await replaceLines('estimate', created.id, lines, trx)
      created.merge(totals)
      await created.save()
      return created
    })
    ctx.params.id = estimate.id
    ctx.response.status(201)
    return { data: estimateJson(await this.load(ctx)) }
  }

  async show(ctx: HttpContext) {
    return { data: estimateJson(await this.load(ctx)) }
  }

  async update(ctx: HttpContext) {
    const companyId = ctx.tenant.companyId
    const estimate = await findForTenant(Estimate, ctx, ctx.params.id)
    if (estimate.status === 'invoiced') throw new AppError('E_ESTIMATE_LOCKED', 409)

    const { lines, ...payload } = await ctx.request.validateUsing(updateEstimateValidator, {
      meta: { companyId, id: estimate.id },
    })
    const job = payload.jobId ? await findForTenant(Job, ctx, payload.jobId) : null
    if (job && !job.customerId) throw jobWithoutCustomer()
    const jobId = job?.id ?? estimate.jobId
    const number = payload.number ?? estimate.number
    if (await this.numberTaken(companyId, jobId, number, estimate.id)) throw duplicateNumber()

    await db.transaction(async (trx) => {
      estimate.useTransaction(trx)
      estimate.merge(payload)
      if (job?.customerId) estimate.customerId = job.customerId
      if (lines) estimate.merge(await replaceLines('estimate', estimate.id, lines, trx))
      await estimate.save()
    })
    return { data: estimateJson(await this.load(ctx)) }
  }

  async status(ctx: HttpContext) {
    const estimate = await findForTenant(Estimate, ctx, ctx.params.id)
    const { status } = await ctx.request.validateUsing(estimateStatusValidator)
    if (status !== estimate.status && !TRANSITIONS[estimate.status].includes(status)) {
      throw new AppError('E_INVALID_STATUS_CHANGE', 409)
    }
    estimate.status = status
    await estimate.save()
    return { data: estimateJson(await this.load(ctx)) }
  }

  /**
   * POST /estimates/:id/invoice → genera el invoice (borrador) del presupuesto aprobado
   */
  async generateInvoice(ctx: HttpContext) {
    const estimate = await findForTenant(Estimate, ctx, ctx.params.id)
    const { issueDate, dueDate } = await ctx.request.validateUsing(generateInvoiceValidator)
    const invoice = await generateInvoiceFromEstimate(estimate, { issueDate, dueDate })
    await invoice.load('lines')
    await invoice.load('customer')
    await invoice.load('job')
    await invoice.load('estimate')
    ctx.response.status(201)
    return { data: invoiceJson(invoice) }
  }

  async destroy(ctx: HttpContext) {
    const estimate = await findForTenant(Estimate, ctx, ctx.params.id)
    if (estimate.status === 'invoiced') throw new AppError('E_ESTIMATE_LOCKED', 409)
    await estimate.delete()
    return { message: t(requestLocale(ctx), 'DELETED') }
  }

  async pdf(ctx: HttpContext) {
    const estimate = await this.load(ctx)
    const pdf = await renderEstimatePdf(ctx.tenant.company, estimate)
    ctx.response.header('Content-Type', 'application/pdf')
    ctx.response.header(
      'Content-Disposition',
      `inline; filename="estimate-${estimate.number}.pdf"`
    )
    return ctx.response.send(pdf)
  }
}
