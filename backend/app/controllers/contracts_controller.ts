import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { errors as vineErrors } from '@vinejs/vine'
import JSZip from 'jszip'
import { DateTime } from 'luxon'
import Contract from '#models/contract'
import type { ContractStatus } from '#models/contract'
import Customer from '#models/customer'
import type Company from '#models/company'
import Estimate from '#models/estimate'
import Job from '#models/job'
import AppError from '#exceptions/app_error'
import { findForTenant, forTenant } from '#helpers/tenant'
import { attachment } from '#services/estimate_numbering'
import {
  contractFileName,
  contractJson,
  contractorSnapshot,
  customerAddress,
  nextContractNumber,
  nextContractTempNumber,
  normalizePayments,
  scopeFromEstimate,
  snapshotOnIssue,
  suggestedPayments,
  today,
  writePayments,
} from '#services/contract_service'
import type { PaymentInput } from '#services/contract_service'
import { renderContractPdf } from '#services/contract_pdf'
import { findOrCreateCustomerByName, saveCustomerEmail } from '#services/customer_job_resolver'
import {
  contractStatusValidator,
  convertContractValidator,
  copyContractValidator,
  createContractValidator,
  exportContractsValidator,
  fromEstimateValidator,
  updateContractValidator,
  voidContractValidator,
} from '#validators/contract'
import { requestLocale, t } from '#i18n/index'
import {
  documentPhotoCaptionValidator,
  documentPhotoValidator,
  signDocumentValidator,
} from '#validators/signed_document'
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

/** Cambios de estado manuales; 'void' solo con POST /contracts/:id/void */
const TRANSITIONS: Record<ContractStatus, ContractStatus[]> = {
  draft: ['sent', 'signed'],
  sent: ['draft', 'signed'],
  signed: [],
  void: [],
}
const EDITABLE: ContractStatus[] = ['draft', 'sent']
const VOIDABLE: ContractStatus[] = ['sent', 'signed']
/** Desde qué estados del presupuesto se puede generar un (pre-)contrato */
const ESTIMATE_OK = ['approved', 'invoiced']

const duplicateNumber = () =>
  new vineErrors.E_VALIDATION_ERROR([
    { field: 'number', rule: 'unique', message: 'Duplicate number' },
  ])

export default class ContractsController {
  private async load(ctx: HttpContext, id: number | string = ctx.params.id) {
    const contract = await findForTenant(Contract, ctx, id)
    await contract.load('payments')
    await contract.load('customer')
    await contract.load('job')
    await contract.load('estimate')
    await contract.load('fromContract')
    await contract.load('photos')
    return contract
  }

  /** Emite el contrato si aún no lo está: número definitivo y copia de cláusulas y contratista */
  private async issue(contract: Contract, company: Company, number?: number) {
    if (contract.number === null) {
      const definitive = number ?? (await nextContractNumber(contract.companyId, contract.kind))
      if (await this.numberTaken(contract, definitive)) throw duplicateNumber()
      contract.number = definitive
    }
    if (!contract.clauses) await snapshotOnIssue(contract, company)
  }

  private async numberTaken(c: Contract, number: number) {
    return Boolean(
      await Contract.query()
        .where('company_id', c.companyId)
        .where('kind', c.kind)
        .where('number', number)
        .whereNot('id', c.id)
        .first()
    )
  }

  /** Cliente de la obra o el elegido; los datos del cliente se prellenan si vienen vacíos */
  private async clientData(ctx: HttpContext, customerId?: number | null, jobId?: number | null) {
    const job = jobId ? await findForTenant(Job, ctx, jobId) : null
    const id = customerId ?? job?.customerId ?? null
    const customer = id ? await findForTenant(Customer, ctx, id) : null
    return { job, customer }
  }

  /**
   * Correo escrito en el contrato: va a la ficha del cliente. Sin cliente elegido pero con
   * nombre, se busca el cliente por nombre o se crea (con su Customer ID) y queda enlazado.
   */
  private async customerForEmail(
    companyId: number,
    customer: Customer | null,
    clientName: string | null | undefined,
    email: string | null | undefined,
    data: { address?: string | null; phone?: string | null }
  ) {
    if (!email) return customer
    const target =
      customer ??
      (clientName?.trim() ? await findOrCreateCustomerByName(companyId, clientName, data) : null)
    await saveCustomerEmail(target, email)
    return target
  }

  async index(ctx: HttpContext) {
    const { kind, status, estimateId } = ctx.request.qs()
    const q = forTenant(Contract.query(), ctx)
      .preload('customer')
      .preload('job')
      .preload('estimate')
      .preload('fromContract')
      .orderBy('contract_date', 'desc')
      .orderBy('id', 'desc')
    if (kind === 'pre_contract' || kind === 'contract') q.where('kind', kind)
    if (status) q.where('status', status)
    if (estimateId) q.where('estimate_id', estimateId)
    return { data: (await q).map(contractJson) }
  }

  async show(ctx: HttpContext) {
    return { data: contractJson(await this.load(ctx)) }
  }

  async store(ctx: HttpContext) {
    const company = ctx.tenant.company
    const {
      payments = [],
      kind,
      ...input
    } = await ctx.request.validateUsing(createContractValidator, {
      meta: { companyId: company.id },
    })
    const { customerEmail, ...data } = input
    const { job, customer: chosen } = await this.clientData(ctx, data.customerId, data.jobId)
    const customer = await this.customerForEmail(company.id, chosen, data.clientName, customerEmail, {
      address: data.clientAddress,
      phone: data.clientPhone,
    })
    const totalPrice = data.totalPrice ?? null
    const rows = normalizePayments(payments as PaymentInput[], totalPrice)
    const created = await db.transaction(async (trx) => {
      const c = await Contract.create(
        {
          ...contractorSnapshot(company),
          clientName: customer?.name ?? null,
          clientPhone: customer?.phone ?? null,
          clientAddress: customerAddress(customer),
          locale: (company.defaultLocale as 'es' | 'en') ?? 'en',
          ...Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined)),
          kind,
          companyId: company.id,
          customerId: customer?.id ?? null,
          jobId: job?.id ?? null,
          contractDate: data.contractDate ?? today(),
          totalPrice,
          tempNumber: await nextContractTempNumber(company.id, kind, trx),
          status: 'draft',
        },
        { client: trx }
      )
      await writePayments(c.id, rows, trx)
      return c
    })
    ctx.response.status(201)
    return { data: contractJson(await this.load(ctx, created.id)) }
  }

  async update(ctx: HttpContext) {
    const company = ctx.tenant.company
    const contract = await findForTenant(Contract, ctx, ctx.params.id)
    if (!EDITABLE.includes(contract.status)) throw new AppError('E_CONTRACT_LOCKED', 409)
    const { payments, customerEmail, ...data } = await ctx.request.validateUsing(
      updateContractValidator,
      { meta: { companyId: company.id } }
    )
    if (data.jobId !== undefined || data.customerId !== undefined) {
      const { job, customer } = await this.clientData(
        ctx,
        data.customerId ?? contract.customerId,
        data.jobId ?? contract.jobId
      )
      if (data.jobId !== undefined) contract.jobId = job?.id ?? null
      contract.customerId = customer?.id ?? null
    }
    if (customerEmail) {
      const current = contract.customerId ? await Customer.find(contract.customerId) : null
      const customer = await this.customerForEmail(
        company.id,
        current,
        data.clientName ?? contract.clientName,
        customerEmail,
        { address: data.clientAddress ?? contract.clientAddress, phone: data.clientPhone ?? contract.clientPhone }
      )
      contract.customerId = customer?.id ?? contract.customerId
    }
    const { customerId, jobId, ...rest } = data
    void customerId
    void jobId
    const localeChanged = rest.locale !== undefined && rest.locale !== contract.locale
    contract.merge(Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)))
    const totalPrice = contract.totalPrice === null ? null : Number(contract.totalPrice)

    await db.transaction(async (trx) => {
      contract.useTransaction(trx)
      if (payments !== undefined) {
        await writePayments(
          contract.id,
          normalizePayments(payments as PaymentInput[], totalPrice),
          trx
        )
      } else if (data.totalPrice !== undefined) {
        // Cambió el total sin enviar pagos: los pagos guardados deben seguir cuadrando
        await contract.load('payments')
        normalizePayments(
          contract.payments.map((p) => ({ kind: p.kind, amount: Number(p.amount), percent: null })),
          totalPrice
        )
      }
      // Cambiar el idioma de un contrato ya emitido vuelve a copiar las cláusulas en ese idioma
      if (localeChanged && contract.clauses) await snapshotOnIssue(contract, company)
      await contract.save()
    })
    return { data: contractJson(await this.load(ctx)) }
  }

  async destroy(ctx: HttpContext) {
    const contract = await findForTenant(Contract, ctx, ctx.params.id)
    if (contract.status !== 'draft') throw new AppError('E_CONTRACT_NOT_DRAFT', 409)
    await deleteAllPhotoFiles({ type: 'contract', doc: contract })
    await contract.delete()
    return { message: t(requestLocale(ctx), 'DELETED') }
  }

  /** POST /contracts/:id/status { status, signedAt?, number? } */
  async status(ctx: HttpContext) {
    const company = ctx.tenant.company
    const contract = await findForTenant(Contract, ctx, ctx.params.id)
    const { status, signedAt, number } = await ctx.request.validateUsing(contractStatusValidator)
    if (status !== contract.status && !TRANSITIONS[contract.status].includes(status)) {
      throw new AppError('E_INVALID_STATUS_CHANGE', 409)
    }
    if (status === 'sent' || status === 'signed') {
      // Al emitir: número definitivo (PC-0001 / C-0001) y copia de cláusulas y contratista
      await this.issue(contract, company, number)
    }
    if (status === 'signed') contract.signedAt = signedAt ?? today()
    if (status === 'draft') contract.signedAt = null
    contract.status = status
    await contract.save()
    return { data: contractJson(await this.load(ctx)) }
  }

  async void(ctx: HttpContext) {
    const contract = await findForTenant(Contract, ctx, ctx.params.id)
    const { reason } = await ctx.request.validateUsing(voidContractValidator)
    if (contract.status === 'void') throw new AppError('E_ALREADY_VOID', 409)
    if (!VOIDABLE.includes(contract.status)) throw new AppError('E_VOID_DRAFT', 409)
    contract.merge({ status: 'void', voidReason: reason, voidedAt: DateTime.now() })
    await contract.save()
    return {
      data: contractJson(await this.load(ctx)),
      message: t(requestLocale(ctx), 'CONTRACT_VOIDED'),
    }
  }

  /** Nuevo borrador a partir de otro contrato (copia o conversión) */
  private async duplicate(
    ctx: HttpContext,
    source: Contract,
    kind: Contract['kind'],
    extra: Partial<Contract>,
    contractDate?: DateTime
  ) {
    await source.load('payments')
    const company = ctx.tenant.company
    return db.transaction(async (trx) => {
      const c = await Contract.create(
        {
          companyId: source.companyId,
          kind,
          customerId: source.customerId,
          jobId: source.jobId,
          estimateId: source.estimateId,
          tempNumber: await nextContractTempNumber(source.companyId, kind, trx),
          number: null,
          contractDate: contractDate ?? today(),
          clientName: source.clientName,
          clientPhone: source.clientPhone,
          clientAddress: source.clientAddress,
          ...contractorSnapshot(company),
          scopeDescription: source.scopeDescription,
          totalPrice: source.totalPrice,
          startDate: source.startDate,
          endDate: source.endDate,
          terminationNoticeDays: source.terminationNoticeDays,
          locale: source.locale,
          notes: source.notes,
          status: 'draft',
          clauses: null,
          ...extra,
        },
        { client: trx }
      )
      await writePayments(
        c.id,
        source.payments.map((p, i) => ({
          kind: p.kind,
          amount: Number(p.amount),
          percent: p.percent === null ? null : Number(p.percent),
          milestone: p.milestone,
          dueCondition: p.dueCondition,
          position: i,
        })),
        trx
      )
      return c
    })
  }

  /** POST /contracts/:id/copy → borrador del mismo tipo con numeración temporal */
  async copy(ctx: HttpContext) {
    const source = await findForTenant(Contract, ctx, ctx.params.id)
    const { contractDate } = await ctx.request.validateUsing(copyContractValidator)
    const c = await this.duplicate(
      ctx,
      source,
      source.kind,
      { copiedFromId: source.id },
      contractDate
    )
    ctx.response.status(201)
    return { data: contractJson(await this.load(ctx, c.id)) }
  }

  /** POST /contracts/:id/convert → contrato (borrador) desde un pre-contrato enviado o firmado */
  async convert(ctx: HttpContext) {
    const source = await findForTenant(Contract, ctx, ctx.params.id)
    const { contractDate } = await ctx.request.validateUsing(convertContractValidator)
    if (source.kind !== 'pre_contract') throw new AppError('E_NOT_PRE_CONTRACT', 409)
    if (!['sent', 'signed'].includes(source.status))
      throw new AppError('E_PRE_CONTRACT_NOT_ISSUED', 409)
    const existing = await Contract.query()
      .where('company_id', source.companyId)
      .where('from_contract_id', source.id)
      .whereNot('status', 'void')
      .first()
    if (existing) throw new AppError('E_ALREADY_CONVERTED', 409)
    const c = await this.duplicate(
      ctx,
      source,
      'contract',
      { fromContractId: source.id },
      contractDate
    )
    ctx.response.status(201)
    return { data: contractJson(await this.load(ctx, c.id)) }
  }

  /** POST /estimates/:id/contract { kind } → pre-contrato o contrato desde un presupuesto aprobado */
  async fromEstimate(ctx: HttpContext) {
    const company = ctx.tenant.company
    const estimate = await findForTenant(Estimate, ctx, ctx.params.id)
    const { kind, contractDate } = await ctx.request.validateUsing(fromEstimateValidator)
    if (!ESTIMATE_OK.includes(estimate.status)) throw new AppError('E_ESTIMATE_NOT_APPROVED', 409)
    await estimate.load('lines')
    await estimate.load('job')
    await estimate.load('customer')
    const locale = (company.defaultLocale as 'es' | 'en') ?? 'en'
    const total = Number(estimate.total)
    const rows = normalizePayments(suggestedPayments(total, locale), total)
    const c = await db.transaction(async (trx) => {
      const created = await Contract.create(
        {
          companyId: company.id,
          kind,
          customerId: estimate.customerId,
          jobId: estimate.jobId,
          estimateId: estimate.id,
          tempNumber: await nextContractTempNumber(company.id, kind, trx),
          contractDate: contractDate ?? today(),
          clientName: estimate.customer?.name ?? null,
          clientPhone: estimate.customer?.phone ?? null,
          clientAddress: customerAddress(estimate.customer) ?? estimate.job?.address ?? null,
          ...contractorSnapshot(company),
          scopeDescription: scopeFromEstimate(estimate),
          totalPrice: total,
          terminationNoticeDays: 7,
          locale,
          status: 'draft',
        },
        { client: trx }
      )
      await writePayments(created.id, rows, trx)
      return created
    })
    ctx.response.status(201)
    return { data: contractJson(await this.load(ctx, c.id)) }
  }

  /** GET /contracts/:id/pdf (?download=1 → adjunto) */
  async pdf(ctx: HttpContext) {
    const contract = await this.load(ctx)
    const pdf = await renderContractPdf(ctx.tenant.company, contract)
    const download = ['1', 'true'].includes(String(ctx.request.input('download', '')))
    ctx.response.header('Content-Type', 'application/pdf')
    ctx.response.header('Content-Disposition', attachment(contractFileName(contract), !download))
    ctx.response.header('Cache-Control', 'no-store')
    return ctx.response.send(pdf)
  }

  /** POST /contracts/export { ids } → .zip con los PDF */
  async exportMany(ctx: HttpContext) {
    const { ids } = await ctx.request.validateUsing(exportContractsValidator)
    const contracts = await forTenant(Contract.query(), ctx)
      .whereIn('id', ids)
      .preload('payments')
      .preload('photos')
      .orderBy('contract_date')
    if (contracts.length !== ids.length) throw new AppError('E_ROW_NOT_FOUND', 404)
    const zip = new JSZip()
    const used = new Set<string>()
    for (const c of contracts) {
      let name = contractFileName(c)
      for (let i = 2; used.has(name); i++)
        name = contractFileName(c).replace(/\.pdf$/, ` (${i}).pdf`)
      used.add(name)
      zip.file(name, await renderContractPdf(ctx.tenant.company, c))
    }
    const bytes = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
    const kinds = new Set(contracts.map((c) => c.kind))
    const word = kinds.size === 1 && kinds.has('pre_contract') ? 'PreContratos' : 'Contratos'
    ctx.response.header('Content-Type', 'application/zip')
    ctx.response.header(
      'Content-Disposition',
      attachment(`${word}-${DateTime.now().toFormat('MM-dd-yyyy')}.zip`)
    )
    ctx.response.header('Cache-Control', 'no-store')
    return ctx.response.send(bytes)
  }

  /**
   * POST /contracts/:id/signatures { role, image?, name? }
   * Cliente: firma dibujada en pantalla. Contratista: la firma guardada en "Mi cuenta".
   * Con las dos firmas el contrato queda firmado (número definitivo y cláusulas copiadas).
   */
  async sign(ctx: HttpContext) {
    const company = ctx.tenant.company
    const contract = await findForTenant(Contract, ctx, ctx.params.id)
    if (!EDITABLE.includes(contract.status)) throw new AppError('E_CONTRACT_LOCKED', 409)
    const { role, image, name } = await ctx.request.validateUsing(signDocumentValidator)
    await applySignature(contract, role, ctx.auth.getUserOrFail(), { image, name })
    if (bothSigned(contract)) {
      await this.issue(contract, company)
      contract.status = 'signed'
      contract.signedAt = today()
    }
    await contract.save()
    return { data: contractJson(await this.load(ctx)) }
  }

  /** DELETE /contracts/:id/signatures/:role → quita una firma mientras no esté firmado */
  async unsign(ctx: HttpContext) {
    const contract = await findForTenant(Contract, ctx, ctx.params.id)
    if (!EDITABLE.includes(contract.status)) throw new AppError('E_CONTRACT_LOCKED', 409)
    const role = ctx.params.role as SignerRole
    if (role !== 'client' && role !== 'contractor') throw new AppError('E_ROW_NOT_FOUND', 404)
    clearSignature(contract, role)
    await contract.save()
    return { data: contractJson(await this.load(ctx)) }
  }

  /** POST /contracts/:id/photos (multipart: photo, stage before|after). Se permite aun firmado. */
  async storePhoto(ctx: HttpContext) {
    const contract = await findForTenant(Contract, ctx, ctx.params.id)
    if (contract.status === 'void') throw new AppError('E_DOCUMENT_VOID', 409)
    const { photo, stage, caption } = await ctx.request.validateUsing(documentPhotoValidator)
    const created = await addDocumentPhoto(
      { type: 'contract', doc: contract },
      stage,
      photo,
      caption ?? null
    )
    ctx.response.status(201)
    return { data: photoJson(created) }
  }

  /** PATCH /contracts/:id/photos/:photoId { caption } → descripción de la foto (también firmado) */
  async updatePhoto(ctx: HttpContext) {
    const contract = await findForTenant(Contract, ctx, ctx.params.id)
    if (contract.status === 'void') throw new AppError('E_DOCUMENT_VOID', 409)
    const { caption } = await ctx.request.validateUsing(documentPhotoCaptionValidator)
    const photo = await findDocumentPhoto({ type: 'contract', doc: contract }, ctx.params.photoId)
    photo.caption = caption || null
    await photo.save()
    return { data: photoJson(photo) }
  }

  async destroyPhoto(ctx: HttpContext) {
    const contract = await findForTenant(Contract, ctx, ctx.params.id)
    if (contract.status === 'void') throw new AppError('E_DOCUMENT_VOID', 409)
    await removeDocumentPhoto(
      await findDocumentPhoto({ type: 'contract', doc: contract }, ctx.params.photoId)
    )
    return { message: t(requestLocale(ctx), 'DELETED') }
  }

  /** GET /contracts/clauses-defaults → textos por defecto (ejemplos en Textos de documentos) */
  async clauseDefaults() {
    const { allDefaultClauses } = await import('#services/contract_clauses')
    return { data: allDefaultClauses() }
  }
}
