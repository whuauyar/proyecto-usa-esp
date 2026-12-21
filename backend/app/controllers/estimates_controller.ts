import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { errors as vineErrors } from '@vinejs/vine'
import Estimate from '#models/estimate'
import type { EstimateStatus } from '#models/estimate'
import Job from '#models/job'
import Invoice from '#models/invoice'
import { resolveCustomerJob, saveCustomerEmail } from '#services/customer_job_resolver'
import Customer from '#models/customer'
import AppError from '#exceptions/app_error'
import { findForTenant, forTenant } from '#helpers/tenant'
import { estimateJson, invoiceJson } from '#serializers/business'
import {
  createEstimateValidator,
  estimateStatusValidator,
  exportEstimatesValidator,
  generateInvoiceValidator,
  updateEstimateValidator,
  voidEstimateValidator,
  copyEstimateValidator,
} from '#validators/business'
import JSZip from 'jszip'
import { DateTime } from 'luxon'
import EstimateLine from '#models/estimate_line'
import { attachment, estimateFileName, nextTempNumber } from '#services/estimate_numbering'
import { estimateTemplateFor, renderEstimateXlsx } from '#services/estimate_xlsx'
import { replaceLines } from '#services/line_writer'
import { documentDefaults } from '#services/document_defaults'
import { generateInvoiceFromEstimate, nextEstimateNumber } from '#services/invoice_service'
import { renderEstimatePdf } from '#services/pdf_service'
import { requestLocale, t } from '#i18n/index'
import { estimateIdsValidator, invoiceBatchValidator } from '#validators/document_send'
import { markEstimatesSent } from '#services/document_delivery'

/**
 * Cambios de estado manuales permitidos. 'invoiced' (Facturado) se marca a mano desde
 * 'approved' y se puede deshacer, salvo que exista un invoice final activo generado antes.
 */
const TRANSITIONS: Record<EstimateStatus, EstimateStatus[]> = {
  draft: ['sent', 'approved', 'rejected'],
  sent: ['draft', 'approved', 'rejected'],
  approved: ['draft', 'sent', 'rejected', 'invoiced'],
  rejected: ['draft', 'sent'],
  invoiced: ['approved'],
  void: [],
}

/** ¿Tiene un invoice final (tabla invoices, flujo antiguo) que no esté anulado? */
async function hasActiveInvoice(estimate: Estimate) {
  const active = await Invoice.query().where('estimate_id', estimate.id).whereNot('status', 'void').first()
  return active !== null
}

/** Solo se editan los borradores y los enviados; el resto se abre en solo lectura */
const EDITABLE: EstimateStatus[] = ['draft', 'sent']
/** Se anulan (conservando el número) los enviados, aprobados y rechazados */
const VOIDABLE: EstimateStatus[] = ['sent', 'approved', 'rejected', 'invoiced']

/** Cliente y obra escritos a mano: hacen falta los dos nombres (la dirección es opcional) */
function manualCustomerJob(input: { customerName?: string; address?: string | null; jobName?: string }) {
  if (!input.customerName && !input.jobName) return null
  const missing = [
    !input.customerName && { field: 'customerName', rule: 'required', message: 'Required' },
    !input.jobName && { field: 'jobName', rule: 'required', message: 'Required' },
  ].filter(Boolean) as { field: string; rule: string; message: string }[]
  if (missing.length) throw new vineErrors.E_VALIDATION_ERROR(missing)
  return { customerName: input.customerName!, address: input.address, jobName: input.jobName! }
}

function missingJob() {
  return new vineErrors.E_VALIDATION_ERROR([
    { field: 'jobName', rule: 'required', message: 'Required' },
  ])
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
    const { customerName, address, jobName, customerEmail, ...fields } = payload
    const manual = manualCustomerJob({ customerName, address, jobName })
    if (!manual && !fields.jobId) throw missingJob()

    const estimate = await db.transaction(async (trx) => {
      const job = manual
        ? (await resolveCustomerJob(companyId, manual, trx)).job
        : await findForTenant(Job, ctx, fields.jobId!)
      if (!job.customerId) throw jobWithoutCustomer()
      if (await this.numberTaken(companyId, job.id, fields.number)) throw duplicateNumber()
      await saveCustomerEmail(await Customer.find(job.customerId, { client: trx }), customerEmail, trx)
      const created = await Estimate.create(
        {
          ...fields,
          jobId: job.id,
          companyId,
          customerId: job.customerId,
          status: fields.status ?? 'draft',
        },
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
    if (!EDITABLE.includes(estimate.status)) throw new AppError('E_ESTIMATE_LOCKED', 409)

    const { lines, ...payload } = await ctx.request.validateUsing(updateEstimateValidator, {
      meta: { companyId, id: estimate.id },
    })
    const { customerName, address, jobName, customerEmail, ...fields } = payload
    const manual = manualCustomerJob({ customerName, address, jobName })

    await db.transaction(async (trx) => {
      const job = manual
        ? (await resolveCustomerJob(companyId, manual, trx)).job
        : fields.jobId
          ? await findForTenant(Job, ctx, fields.jobId)
          : null
      if (job && !job.customerId) throw jobWithoutCustomer()
      const jobId = job?.id ?? estimate.jobId
      const number = fields.number ?? estimate.number
      if (number !== null && (await this.numberTaken(companyId, jobId, number, estimate.id))) {
        throw duplicateNumber()
      }
      estimate.useTransaction(trx)
      estimate.merge(fields)
      if (job?.customerId) {
        estimate.jobId = job.id
        estimate.customerId = job.customerId
      }
      if (lines) estimate.merge(await replaceLines('estimate', estimate.id, lines, trx))
      await estimate.save()
      if (customerEmail && estimate.customerId)
        await saveCustomerEmail(await Customer.find(estimate.customerId, { client: trx }), customerEmail, trx)
    })
    return { data: estimateJson(await this.load(ctx)) }
  }

  async status(ctx: HttpContext) {
    const estimate = await findForTenant(Estimate, ctx, ctx.params.id)
    const { status, number } = await ctx.request.validateUsing(estimateStatusValidator)
    if (status !== estimate.status && !TRANSITIONS[estimate.status].includes(status)) {
      throw new AppError('E_INVALID_STATUS_CHANGE', 409)
    }
    if (estimate.status === 'invoiced' && status !== 'invoiced' && (await hasActiveInvoice(estimate))) {
      throw new AppError('E_ESTIMATE_INVOICED', 409)
    }
    // Una copia con numeración temporal recibe su número definitivo al enviarse o aprobarse
    if (estimate.number === null && (status === 'sent' || status === 'approved')) {
      const definitive = number ?? (await nextEstimateNumber(estimate.companyId, estimate.jobId))
      if (await this.numberTaken(estimate.companyId, estimate.jobId, definitive, estimate.id)) {
        throw duplicateNumber()
      }
      estimate.number = definitive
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

  /**
   * POST /estimates/invoice-batch { ids, issue?, dueDate? } → un invoice por cada presupuesto
   * aprobado; los demás se omiten con el motivo. issue=true lo emite directamente.
   */
  async invoiceBatch(ctx: HttpContext) {
    const { ids, issue, dueDate } = await ctx.request.validateUsing(invoiceBatchValidator)
    const estimates = await forTenant(Estimate.query(), ctx)
      .whereIn('id', ids)
      .orderBy('issue_date')
      .orderBy('id')
    if (estimates.length !== ids.length) throw new AppError('E_ROW_NOT_FOUND', 404)
    const issueDate = DateTime.now().startOf('day')
    const due = dueDate ? dueDate.startOf('day') : issueDate.plus({ days: 15 })
    const created = []
    const skipped = []
    for (const estimate of estimates) {
      const label = estimateJson(estimate).label
      if (estimate.status !== 'approved') {
        skipped.push({
          estimateId: estimate.id,
          label,
          reason: estimate.status === 'invoiced' ? 'invoiced' : 'not_approved',
          status: estimate.status,
        })
        continue
      }
      try {
        const invoice = await generateInvoiceFromEstimate(estimate, {
          status: issue ? 'issued' : 'draft',
          issueDate,
          dueDate: due,
        })
        created.push({
          estimateId: estimate.id,
          label,
          invoiceId: invoice.id,
          invoiceNumber: invoice.number,
          status: invoice.status,
        })
      } catch (err) {
        if (!(err instanceof AppError)) throw err
        skipped.push({
          estimateId: estimate.id,
          label,
          reason: 'invoiced',
          status: estimate.status,
        })
      }
    }
    return { data: { created, skipped } }
  }

  /** POST /estimates/mark-sent { ids } → los borradores pasan a enviados (con número definitivo) */
  async markSent(ctx: HttpContext) {
    const { ids } = await ctx.request.validateUsing(estimateIdsValidator)
    const estimates = await forTenant(Estimate.query(), ctx).whereIn('id', ids).orderBy('id')
    if (estimates.length !== ids.length) throw new AppError('E_ROW_NOT_FOUND', 404)
    const changed = await markEstimatesSent(estimates)
    return {
      data: {
        changed: changed.map((e) => ({ id: e.id, label: estimateJson(e).label, status: e.status })),
      },
    }
  }

  /** Borrado físico: solo borradores. Los demás se anulan (POST /estimates/:id/void) */
  async destroy(ctx: HttpContext) {
    const estimate = await findForTenant(Estimate, ctx, ctx.params.id)
    if (estimate.status !== 'draft') throw new AppError('E_ESTIMATE_NOT_DRAFT', 409)
    await estimate.delete()
    return { message: t(requestLocale(ctx), 'DELETED') }
  }

  /**
   * POST /estimates/:id/void { reason } → estado 'void' con motivo; conserva el número.
   * Un presupuesto facturado no se anula mientras tenga un invoice activo (al anular el
   * invoice, el presupuesto vuelve a 'approved' y entonces sí se puede anular).
   */
  async void(ctx: HttpContext) {
    const estimate = await findForTenant(Estimate, ctx, ctx.params.id)
    const { reason } = await ctx.request.validateUsing(voidEstimateValidator)
    if (estimate.status === 'invoiced' && (await hasActiveInvoice(estimate))) {
      throw new AppError('E_ESTIMATE_INVOICED', 409)
    }
    if (estimate.status === 'void') throw new AppError('E_ALREADY_VOID', 409)
    if (!VOIDABLE.includes(estimate.status)) throw new AppError('E_VOID_DRAFT', 409)
    estimate.merge({ status: 'void', voidReason: reason, voidedAt: DateTime.now() })
    await estimate.save()
    return { data: estimateJson(await this.load(ctx)), message: t(requestLocale(ctx), 'VOIDED') }
  }

  /**
   * POST /estimates/:id/copy → nuevo borrador con las mismas líneas, obra, cliente y textos,
   * fecha de hoy y numeración temporal BORR-0001 (el número definitivo llega al enviarlo)
   */
  async copy(ctx: HttpContext) {
    const source = await findForTenant(Estimate, ctx, ctx.params.id)
    const { issueDate } = await ctx.request.validateUsing(copyEstimateValidator)
    await source.load('lines')
    const created = await db.transaction(async (trx) => {
      const copy = await Estimate.create(
        {
          companyId: source.companyId,
          customerId: source.customerId,
          jobId: source.jobId,
          number: null,
          tempNumber: await nextTempNumber(source.companyId, trx),
          copiedFromId: source.id,
          issueDate: issueDate ?? DateTime.now().startOf('day'),
          validUntil: null,
          status: 'draft',
          subtotal: source.subtotal,
          total: source.total,
          termsText: source.termsText,
          reminderText: source.reminderText,
          notes: source.notes,
        },
        { client: trx }
      )
      await EstimateLine.createMany(
        source.lines.map((l) => ({
          estimateId: copy.id,
          position: l.position,
          lineDate: l.lineDate,
          unitLabel: l.unitLabel,
          description: l.description,
          men: l.men,
          hours: l.hours,
          amount: l.amount,
          costCode: l.costCode,
          isSectionHeader: l.isSectionHeader,
        })),
        { client: trx }
      )
      return copy
    })
    ctx.params.id = created.id
    ctx.response.status(201)
    return { data: estimateJson(await this.load(ctx)) }
  }

  /** GET /estimates/:id/pdf (?download=1 → como adjunto) */
  async pdf(ctx: HttpContext) {
    const estimate = await this.load(ctx)
    const pdf = await renderEstimatePdf(ctx.tenant.company, estimate)
    const download = ['1', 'true'].includes(String(ctx.request.input('download', '')))
    ctx.response.header('Content-Type', 'application/pdf')
    ctx.response.header(
      'Content-Disposition',
      attachment(estimateFileName(estimate, 'pdf'), !download)
    )
    ctx.response.header('Cache-Control', 'no-store')
    return ctx.response.send(pdf)
  }

  /** GET /estimates/:id/xlsx → Excel con la plantilla de la empresa, como adjunto */
  async xlsx(ctx: HttpContext) {
    const estimate = await this.load(ctx)
    const file = await renderEstimateXlsx(ctx.tenant.company, estimate)
    ctx.response.header(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )
    ctx.response.header('Content-Disposition', attachment(estimateFileName(estimate, 'xlsx')))
    ctx.response.header('Cache-Control', 'no-store')
    return ctx.response.send(file)
  }

  /** POST /estimates/export { ids, format } → .zip con varios PDF o Excel */
  async exportMany(ctx: HttpContext) {
    const { ids, format } = await ctx.request.validateUsing(exportEstimatesValidator)
    const estimates = await forTenant(Estimate.query(), ctx)
      .whereIn('id', ids)
      .preload('lines')
      .preload('customer')
      .preload('job')
      .orderBy('issue_date')
    if (estimates.length !== ids.length) throw new AppError('E_ROW_NOT_FOUND', 404)

    const company = ctx.tenant.company
    const template = format === 'xlsx' ? await estimateTemplateFor(company) : undefined
    const zip = new JSZip()
    const used = new Set<string>()
    for (const estimate of estimates) {
      let name = estimateFileName(estimate, format)
      for (let i = 2; used.has(name); i++)
        name = estimateFileName(estimate, format).replace(/\.(\w+)$/, ` (${i}).$1`)
      used.add(name)
      zip.file(
        name,
        format === 'pdf'
          ? await renderEstimatePdf(company, estimate)
          : await renderEstimateXlsx(company, estimate, template)
      )
    }
    const bytes = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
    const stamp = DateTime.now().toFormat('MM-dd-yyyy')
    ctx.response.header('Content-Type', 'application/zip')
    ctx.response.header(
      'Content-Disposition',
      attachment(`Invoices-${stamp}-${format.toUpperCase()}.zip`)
    )
    ctx.response.header('Cache-Control', 'no-store')
    return ctx.response.send(bytes)
  }
}
