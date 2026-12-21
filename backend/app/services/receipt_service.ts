import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import type { DateTime } from 'luxon'
import type Receipt from '#models/receipt'
import { photoJson, signaturesJson } from '#services/signed_documents'

/** R-0001 */
export const receiptLabel = (r: Pick<Receipt, 'number'>) => `R-${String(r.number).padStart(4, '0')}`

/** MM-DD-YYYY-Recibo-R-0001.pdf */
export const receiptFileName = (r: Receipt) =>
  `${r.receiptDate.toFormat('MM-dd-yyyy')}-Recibo-${receiptLabel(r)}.pdf`

export async function nextReceiptNumber(companyId: number, trx?: TransactionClientContract) {
  const row = await (trx ?? db)
    .from('receipts')
    .where('company_id', companyId)
    .max('number as max')
    .first()
  return Number(row?.max ?? 0) + 1
}

const day = (d: DateTime | null | undefined) => (d ? d.toISODate() : null)

export function receiptJson(r: Receipt) {
  return {
    id: r.id,
    label: receiptLabel(r),
    number: r.number,
    status: r.status,
    locale: r.locale,
    customerId: r.customerId,
    jobId: r.jobId,
    contractId: r.contractId,
    receiptDate: day(r.receiptDate),
    clientName: r.clientName,
    clientAddress: r.clientAddress,
    description: r.description,
    details: r.details,
    amount: Number(r.amount),
    paymentMethod: r.paymentMethod,
    paymentReference: r.paymentReference,
    notes: r.notes,
    editedAfterSigningAt: r.editedAfterSigningAt?.toISO() ?? null,
    edits: r.$preloaded.edits
      ? r.edits.map((e) => ({
          id: e.id,
          userName: e.userName,
          changes: e.changes,
          createdAt: e.createdAt?.toISO() ?? null,
        }))
      : undefined,
    voidReason: r.voidReason,
    voidedAt: r.voidedAt,
    customer: r.$preloaded.customer
      ? r.customer
        ? { id: r.customer.id, name: r.customer.name, email: r.customer.email }
        : null
      : undefined,
    job: r.$preloaded.job
      ? r.job
        ? { id: r.job.id, name: r.job.name, address: r.job.address }
        : null
      : undefined,
    signatures: signaturesJson(r, r.$preloaded.photos !== undefined),
    photos: r.$preloaded.photos ? r.photos.map(photoJson) : undefined,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }
}

/** Campos que se comparan para el historial de cambios después de firmar */
export function receiptSnapshot(r: Receipt, jobName: string | null): Record<string, string | null> {
  const str = (v: unknown) => (v === null || v === undefined || v === '' ? null : String(v))
  return {
    receiptDate: r.receiptDate?.toISODate() ?? null,
    amount: str(Number(r.amount).toFixed(2)),
    clientName: str(r.clientName),
    clientAddress: str(r.clientAddress),
    job: str(jobName),
    description: str(r.description),
    details: str(r.details),
    paymentMethod: str(r.paymentMethod),
    paymentReference: str(r.paymentReference),
    notes: str(r.notes),
    locale: str(r.locale),
  }
}

export function diffSnapshots(
  before: Record<string, string | null>,
  after: Record<string, string | null>
) {
  const changes: Record<string, { from: string | null; to: string | null }> = {}
  for (const key of Object.keys(after)) {
    if (before[key] !== after[key]) changes[key] = { from: before[key], to: after[key] }
  }
  return changes
}
