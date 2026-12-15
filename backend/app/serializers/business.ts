import type { DateTime } from 'luxon'
import { estimateLabel } from '#services/estimate_numbering'
import type Customer from '#models/customer'
import type Job from '#models/job'
import type JobPhoto from '#models/job_photo'
import type Estimate from '#models/estimate'
import type Invoice from '#models/invoice'
import type EstimateLine from '#models/estimate_line'
import type InvoiceLine from '#models/invoice_line'

/**
 * Representación JSON (camelCase) de las entidades de negocio.
 */
const day = (d: DateTime | null | undefined) => (d ? d.toISODate() : null)

export function customerJson(c: Customer) {
  return {
    id: c.id,
    name: c.name,
    address: c.address,
    cityStateZip: c.cityStateZip,
    externalCode: c.externalCode,
    email: c.email,
    phone: c.phone,
    notes: c.notes,
    createdAt: c.createdAt,
  }
}

export function photoJson(p: JobPhoto) {
  return {
    id: p.id,
    jobId: p.jobId,
    url: p.url,
    categoryId: p.categoryId,
    caption: p.caption,
    captionEs: p.captionEs,
    isPublic: p.isPublic,
    position: p.position,
  }
}

export function jobJson(j: Job) {
  return {
    id: j.id,
    customerId: j.customerId,
    customer: j.$preloaded.customer
      ? j.customer
        ? { id: j.customer.id, name: j.customer.name }
        : null
      : undefined,
    name: j.name,
    address: j.address,
    workType: j.workType,
    categoryId: j.categoryId,
    status: j.status,
    description: j.description,
    coverPhotoId: j.coverPhotoId,
    photos: j.$preloaded.photos ? j.photos.map(photoJson) : undefined,
    createdAt: j.createdAt,
  }
}

export function lineJson(l: EstimateLine | InvoiceLine) {
  return {
    id: l.id,
    position: l.position,
    lineDate: day(l.lineDate),
    unitLabel: l.unitLabel,
    description: l.description,
    men: l.men,
    hours: l.hours,
    amount: l.amount,
    costCode: l.costCode,
    isSectionHeader: l.isSectionHeader,
  }
}

const relations = (doc: Estimate | Invoice) => ({
  customer: doc.$preloaded.customer ? customerJson(doc.customer) : undefined,
  job: doc.$preloaded.job ? { id: doc.job.id, name: doc.job.name, address: doc.job.address, workType: doc.job.workType } : undefined,
  lines: doc.$preloaded.lines ? doc.lines.map(lineJson) : undefined,
})

export function estimateJson(e: Estimate) {
  return {
    id: e.id,
    number: e.number,
    tempNumber: e.tempNumber,
    label: estimateLabel(e),
    copiedFromId: e.copiedFromId,
    voidReason: e.voidReason,
    voidedAt: e.voidedAt,
    customerId: e.customerId,
    jobId: e.jobId,
    issueDate: day(e.issueDate),
    validUntil: day(e.validUntil),
    status: e.status,
    subtotal: e.subtotal,
    total: e.total,
    termsText: e.termsText,
    reminderText: e.reminderText,
    notes: e.notes,
    sourceFile: e.sourceFile,
    ...relations(e),
    invoices: e.$preloaded.invoices
      ? e.invoices.map((i) => ({ id: i.id, number: i.number, status: i.status }))
      : undefined,
    updatedAt: e.updatedAt,
  }
}

export function invoiceJson(i: Invoice) {
  return {
    id: i.id,
    number: i.number,
    customerId: i.customerId,
    jobId: i.jobId,
    estimateId: i.estimateId,
    estimate: i.$preloaded.estimate && i.estimate ? { id: i.estimate.id, number: i.estimate.number } : undefined,
    issueDate: day(i.issueDate),
    dueDate: day(i.dueDate),
    status: i.status,
    paidAt: i.paidAt,
    subtotal: i.subtotal,
    total: i.total,
    termsText: i.termsText,
    reminderText: i.reminderText,
    notes: i.notes,
    ...relations(i),
    updatedAt: i.updatedAt,
  }
}
