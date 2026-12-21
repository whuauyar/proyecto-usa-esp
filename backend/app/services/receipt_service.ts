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
    amount: Number(r.amount),
    paymentMethod: r.paymentMethod,
    paymentReference: r.paymentReference,
    notes: r.notes,
    voidReason: r.voidReason,
    voidedAt: r.voidedAt,
    customer: r.$preloaded.customer
      ? r.customer
        ? { id: r.customer.id, name: r.customer.name }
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
