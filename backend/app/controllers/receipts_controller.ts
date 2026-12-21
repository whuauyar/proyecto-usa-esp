import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import JSZip from 'jszip'
import Receipt from '#models/receipt'
import Customer from '#models/customer'
import Job from '#models/job'
import Contract from '#models/contract'
import AppError from '#exceptions/app_error'
import { findForTenant, forTenant } from '#helpers/tenant'
import { attachment } from '#services/estimate_numbering'
import { customerAddress } from '#services/contract_service'
import { resolveCustomerJob, saveCustomerEmail } from '#services/customer_job_resolver'
import { nextCustomerCode } from '#services/customer_codes'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import {
  diffSnapshots,
  nextReceiptNumber,
  receiptFileName,
  receiptJson,
  receiptSnapshot,
} from '#services/receipt_service'
import ReceiptEdit from '#models/receipt_edit'
import { renderReceiptPdf } from '#services/receipt_pdf'
import {
  addDocumentPhoto,
  applySignature,
  bothSigned,
  clearSignature,
  deleteAllPhotoFiles,
  findDocumentPhoto,
  photoJson,
  removeDocumentPhoto,
} from '#services/signed_documents'
import type { SignerRole } from '#services/signed_documents'
import {
  copyReceiptValidator,
  createReceiptValidator,
  exportReceiptsValidator,
  updateReceiptValidator,
  voidReceiptValidator,
} from '#validators/receipt'
import {
  documentPhotoCaptionValidator,
  documentPhotoValidator,
  signDocumentValidator,
} from '#validators/signed_document'
import { requestLocale, t } from '#i18n/index'

const defined = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>

/**
 * Recibos de pago: lo mínimo (cliente, monto, concepto, forma de pago), fotos Antes/Después
 * y firmas en pantalla. Se editan mientras falte alguna firma; con las dos quedan firmados.
 * Un recibo firmado no se borra: se anula con motivo.
 */
export default class ReceiptsController {
  private async load(ctx: HttpContext, id: number | string = ctx.params.id) {
    const receipt = await findForTenant(Receipt, ctx, id)
    await receipt.load('customer')
    await receipt.load('job')
    await receipt.load('photos')
    await receipt.load('edits')
    await receipt.load('contract')
    return receipt
  }

  private editable(r: Receipt) {
    if (r.status !== 'draft') throw new AppError('E_RECEIPT_LOCKED', 409)
  }

  /** Datos del cliente desde el contrato, la obra o el cliente elegidos */
  private async related(
    ctx: HttpContext,
    data: { customerId?: number | null; jobId?: number | null; contractId?: number | null }
  ) {
    const contract = data.contractId ? await findForTenant(Contract, ctx, data.contractId) : null
    const jobId = data.jobId ?? contract?.jobId ?? null
    const job = jobId ? await findForTenant(Job, ctx, jobId) : null
    const customerId = data.customerId ?? contract?.customerId ?? job?.customerId ?? null
    const customer = customerId ? await findForTenant(Customer, ctx, customerId) : null
    return { contract, job, customer }
  }

  /**
   * "Recibimos de" y "Obra" escritos a mano: el cliente se busca por nombre (sin distinguir
   * mayúsculas) o se crea con su Customer ID; la obra igual, dentro de ese cliente.
   * Sin obra escrita se conserva la obra elegida si es de ese mismo cliente.
   */
  private async byName(
    companyId: number,
    input: {
      name: string
      address: string | null
      jobName: string | null
      fallbackJob: Job | null
    },
    trx: TransactionClientContract
  ) {
    if (input.jobName) {
      return resolveCustomerJob(
        companyId,
        { customerName: input.name, address: input.address, jobName: input.jobName },
        trx
      )
    }
    let customer = await Customer.query({ client: trx })
      .where('company_id', companyId)
      .whereRaw('lower(name) = ?', [input.name.toLowerCase()])
      .orderBy('id')
      .first()
    if (!customer) {
      customer = await Customer.create(
        {
          companyId,
          name: input.name,
          address: input.address,
          externalCode: await nextCustomerCode(companyId, trx),
        },
        { client: trx }
      )
    }
    const job = input.fallbackJob?.customerId === customer.id ? input.fallbackJob : null
    return { customer, job }
  }

  async index(ctx: HttpContext) {
    const { status, contractId } = ctx.request.qs()
    const q = forTenant(Receipt.query(), ctx)
      .preload('customer')
      .preload('job')
      .orderBy('receipt_date', 'desc')
      .orderBy('id', 'desc')
    if (status) q.where('status', status)
    if (contractId) q.where('contract_id', contractId)
    return { data: (await q).map(receiptJson) }
  }

  async show(ctx: HttpContext) {
    return { data: receiptJson(await this.load(ctx)) }
  }

  async store(ctx: HttpContext) {
    const company = ctx.tenant.company
    const data = await ctx.request.validateUsing(createReceiptValidator, {
      meta: { companyId: company.id },
    })
    const { jobName, customerEmail, ...fields } = data
    const related = await this.related(ctx, fields)
    const { contract } = related
    const created = await db.transaction(async (trx) => {
      // Bloquea la empresa para que dos recibos simultáneos no tomen el mismo número
      await trx.from('companies').where('id', company.id).forUpdate().first()
      const { customer, job } = fields.clientName
        ? await this.byName(
            company.id,
            {
              name: fields.clientName,
              address: fields.clientAddress ?? null,
              jobName: jobName ?? null,
              fallbackJob: related.job,
            },
            trx
          )
        : related
      await saveCustomerEmail(customer, customerEmail, trx)
      return Receipt.create(
        {
          clientName: contract?.clientName ?? customer?.name ?? null,
          clientAddress:
            contract?.clientAddress ?? customerAddress(customer) ?? job?.address ?? null,
          locale: (company.defaultLocale as 'es' | 'en') ?? 'en',
          ...defined(fields),
          companyId: company.id,
          customerId: customer?.id ?? null,
          jobId: job?.id ?? null,
          contractId: contract?.id ?? null,
          receiptDate: fields.receiptDate ?? DateTime.now().startOf('day'),
          number: await nextReceiptNumber(company.id, trx),
          status: 'draft',
        },
        { client: trx }
      )
    })
    ctx.response.status(201)
    return { data: receiptJson(await this.load(ctx, created.id)) }
  }

  async update(ctx: HttpContext) {
    const company = ctx.tenant.company
    const receipt = await findForTenant(Receipt, ctx, ctx.params.id)
    // Firmado también se edita (lo pidió William), pero queda el historial de cambios
    if (receipt.status === 'void') throw new AppError('E_RECEIPT_LOCKED', 409)
    const signed = receipt.status === 'signed'
    const jobNameOf = async (jobId: number | null) =>
      jobId ? ((await Job.find(jobId))?.name ?? null) : null
    const before = receiptSnapshot(receipt, await jobNameOf(receipt.jobId))
    const data = await ctx.request.validateUsing(updateReceiptValidator, {
      meta: { companyId: company.id },
    })
    const { customerId, jobId, contractId, receiptDate, jobName, customerEmail, ...rest } = data
    const related = await this.related(ctx, {
      customerId: customerId === undefined ? receipt.customerId : customerId,
      jobId: jobId === undefined ? receipt.jobId : jobId,
      contractId: contractId === undefined ? receipt.contractId : contractId,
    })
    const name = rest.clientName === undefined ? null : rest.clientName
    await db.transaction(async (trx) => {
      const { customer, job } = name
        ? await this.byName(
            company.id,
            {
              name,
              address: rest.clientAddress ?? null,
              jobName: jobName ?? null,
              fallbackJob: jobName === null || jobName === '' ? null : related.job,
            },
            trx
          )
        : related
      await saveCustomerEmail(customer, customerEmail, trx)
      receipt.useTransaction(trx)
      receipt.merge({
        customerId: customer?.id ?? null,
        jobId: job?.id ?? null,
        contractId: related.contract?.id ?? null,
      })
      if (receiptDate) receipt.receiptDate = receiptDate
      receipt.merge(defined(rest))
      if (signed) {
        const changes = diffSnapshots(before, receiptSnapshot(receipt, job?.name ?? null))
        if (Object.keys(changes).length) {
          const user = ctx.auth.getUserOrFail()
          await ReceiptEdit.create(
            {
              receiptId: receipt.id,
              userId: user.id,
              userName: user.fullName || user.email,
              changes,
            },
            { client: trx }
          )
          receipt.editedAfterSigningAt = DateTime.now()
        }
      }
      await receipt.save()
    })
    return { data: receiptJson(await this.load(ctx)) }
  }

  async destroy(ctx: HttpContext) {
    const receipt = await findForTenant(Receipt, ctx, ctx.params.id)
    if (receipt.status !== 'draft') throw new AppError('E_RECEIPT_NOT_DRAFT', 409)
    await deleteAllPhotoFiles({ type: 'receipt', doc: receipt })
    await receipt.delete()
    return { message: t(requestLocale(ctx), 'DELETED') }
  }

  /** POST /receipts/:id/void { reason } (solo firmados) */
  async void(ctx: HttpContext) {
    const receipt = await findForTenant(Receipt, ctx, ctx.params.id)
    const { reason } = await ctx.request.validateUsing(voidReceiptValidator)
    if (receipt.status === 'void') throw new AppError('E_ALREADY_VOID', 409)
    if (receipt.status !== 'signed') throw new AppError('E_VOID_UNSIGNED', 409)
    receipt.merge({ status: 'void', voidReason: reason, voidedAt: DateTime.now() })
    await receipt.save()
    return {
      data: receiptJson(await this.load(ctx)),
      message: t(requestLocale(ctx), 'RECEIPT_VOIDED'),
    }
  }

  /** POST /receipts/:id/signatures { role, image?, name? } → con las dos firmas queda firmado */
  async sign(ctx: HttpContext) {
    const receipt = await findForTenant(Receipt, ctx, ctx.params.id)
    this.editable(receipt)
    const { role, image, name } = await ctx.request.validateUsing(signDocumentValidator)
    await applySignature(receipt, role, ctx.auth.getUserOrFail(), { image, name })
    if (bothSigned(receipt)) receipt.status = 'signed'
    await receipt.save()
    return { data: receiptJson(await this.load(ctx)) }
  }

  async unsign(ctx: HttpContext) {
    const receipt = await findForTenant(Receipt, ctx, ctx.params.id)
    this.editable(receipt)
    const role = ctx.params.role as SignerRole
    if (role !== 'client' && role !== 'contractor') throw new AppError('E_ROW_NOT_FOUND', 404)
    clearSignature(receipt, role)
    await receipt.save()
    return { data: receiptJson(await this.load(ctx)) }
  }

  /** POST /receipts/:id/photos (multipart: photo, stage). Se permite aun firmado. */
  async storePhoto(ctx: HttpContext) {
    const receipt = await findForTenant(Receipt, ctx, ctx.params.id)
    if (receipt.status === 'void') throw new AppError('E_DOCUMENT_VOID', 409)
    const { photo, stage, caption } = await ctx.request.validateUsing(documentPhotoValidator)
    const created = await addDocumentPhoto(
      { type: 'receipt', doc: receipt },
      stage,
      photo,
      caption ?? null
    )
    ctx.response.status(201)
    return { data: photoJson(created) }
  }

  /** PATCH /receipts/:id/photos/:photoId { caption } → descripción de la foto (también firmado) */
  async updatePhoto(ctx: HttpContext) {
    const receipt = await findForTenant(Receipt, ctx, ctx.params.id)
    if (receipt.status === 'void') throw new AppError('E_DOCUMENT_VOID', 409)
    const { caption } = await ctx.request.validateUsing(documentPhotoCaptionValidator)
    const photo = await findDocumentPhoto({ type: 'receipt', doc: receipt }, ctx.params.photoId)
    photo.caption = caption || null
    await photo.save()
    return { data: photoJson(photo) }
  }

  async destroyPhoto(ctx: HttpContext) {
    const receipt = await findForTenant(Receipt, ctx, ctx.params.id)
    if (receipt.status === 'void') throw new AppError('E_DOCUMENT_VOID', 409)
    await removeDocumentPhoto(
      await findDocumentPhoto({ type: 'receipt', doc: receipt }, ctx.params.photoId)
    )
    return { message: t(requestLocale(ctx), 'DELETED') }
  }

  /** GET /receipts/:id/pdf (?download=1 → adjunto) */
  async pdf(ctx: HttpContext) {
    const receipt = await this.load(ctx)
    const pdf = await renderReceiptPdf(ctx.tenant.company, receipt)
    const download = ['1', 'true'].includes(String(ctx.request.input('download', '')))
    ctx.response.header('Content-Type', 'application/pdf')
    ctx.response.header('Content-Disposition', attachment(receiptFileName(receipt), !download))
    ctx.response.header('Cache-Control', 'no-store')
    return ctx.response.send(pdf)
  }

  /**
   * POST /receipts/:id/copy { receiptDate? } → recibo nuevo en borrador con los mismos datos
   * (cliente, obra, monto, concepto, pago). Sin fotos, firmas ni historial.
   */
  async copy(ctx: HttpContext) {
    const company = ctx.tenant.company
    const source = await findForTenant(Receipt, ctx, ctx.params.id)
    const { receiptDate } = await ctx.request.validateUsing(copyReceiptValidator)
    const created = await db.transaction(async (trx) => {
      await trx.from('companies').where('id', company.id).forUpdate().first()
      return Receipt.create(
        {
          companyId: company.id,
          number: await nextReceiptNumber(company.id, trx),
          status: 'draft',
          receiptDate: receiptDate ?? DateTime.now().startOf('day'),
          customerId: source.customerId,
          jobId: source.jobId,
          contractId: source.contractId,
          clientName: source.clientName,
          clientAddress: source.clientAddress,
          amount: source.amount,
          description: source.description,
          details: source.details,
          paymentMethod: source.paymentMethod,
          paymentReference: source.paymentReference,
          notes: source.notes,
          locale: source.locale,
        },
        { client: trx }
      )
    })
    ctx.response.status(201)
    return { data: receiptJson(await this.load(ctx, created.id)) }
  }

  /** POST /receipts/export { ids } → .zip con los PDF */
  async exportMany(ctx: HttpContext) {
    const { ids } = await ctx.request.validateUsing(exportReceiptsValidator)
    const receipts = await forTenant(Receipt.query(), ctx)
      .whereIn('id', ids)
      .preload('customer')
      .preload('job')
      .preload('photos')
      .preload('contract')
      .orderBy('receipt_date')
      .orderBy('id')
    if (receipts.length !== ids.length) throw new AppError('E_ROW_NOT_FOUND', 404)
    const zip = new JSZip()
    const used = new Set<string>()
    for (const r of receipts) {
      let name = receiptFileName(r)
      for (let i = 2; used.has(name); i++) name = receiptFileName(r).replace(/\.pdf$/, ` (${i}).pdf`)
      used.add(name)
      zip.file(name, await renderReceiptPdf(ctx.tenant.company, r))
    }
    const bytes = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
    ctx.response.header('Content-Type', 'application/zip')
    ctx.response.header(
      'Content-Disposition',
      attachment(`Recibos-${DateTime.now().toFormat('MM-dd-yyyy')}.zip`)
    )
    ctx.response.header('Cache-Control', 'no-store')
    return ctx.response.send(bytes)
  }
}
