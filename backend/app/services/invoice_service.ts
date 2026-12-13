import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import Estimate from '#models/estimate'
import Invoice from '#models/invoice'
import InvoiceLine from '#models/invoice_line'
import AppError from '#exceptions/app_error'

export async function nextInvoiceNumber(companyId: number, trx?: TransactionClientContract) {
  const row = await (trx ?? db)
    .from('invoices')
    .where('company_id', companyId)
    .max('number as max')
    .first()
  return Number(row?.max ?? 0) + 1
}

export async function nextEstimateNumber(companyId: number, jobId: number) {
  const row = await db
    .from('estimates')
    .where('company_id', companyId)
    .where('job_id', jobId)
    .max('number as max')
    .first()
  return Number(row?.max ?? 0) + 1
}

/**
 * Genera un invoice (borrador, o emitido si status='issued') desde un
 * presupuesto APROBADO. Copia las líneas y deja el presupuesto en 'invoiced'.
 * Un presupuesto se factura una sola vez, salvo que su invoice esté anulado.
 */
export async function generateInvoiceFromEstimate(
  estimate: Estimate,
  options: { status?: 'draft' | 'issued'; issueDate?: DateTime; dueDate?: DateTime | null } = {}
) {
  if (estimate.status !== 'approved') {
    throw new AppError('E_ESTIMATE_NOT_APPROVED', 409)
  }

  return db.transaction(async (trx) => {
    const active = await Invoice.query({ client: trx })
      .where('estimate_id', estimate.id)
      .whereNot('status', 'void')
      .first()
    if (active) throw new AppError('E_ESTIMATE_ALREADY_INVOICED', 409)

    await estimate.load('lines')
    const issueDate = options.issueDate ?? DateTime.now().startOf('day')

    const invoice = await Invoice.create(
      {
        companyId: estimate.companyId,
        customerId: estimate.customerId,
        jobId: estimate.jobId,
        estimateId: estimate.id,
        number: await nextInvoiceNumber(estimate.companyId, trx),
        issueDate,
        dueDate: options.dueDate === undefined ? issueDate : options.dueDate,
        status: options.status ?? 'draft',
        subtotal: estimate.subtotal,
        total: estimate.total,
        termsText: estimate.termsText,
        reminderText: estimate.reminderText,
        notes: estimate.notes,
      },
      { client: trx }
    )

    await InvoiceLine.createMany(
      estimate.lines.map((l) => ({
        invoiceId: invoice.id,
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

    estimate.useTransaction(trx)
    estimate.status = 'invoiced'
    await estimate.save()
    return invoice
  })
}
