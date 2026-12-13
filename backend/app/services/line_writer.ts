import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import EstimateLine from '#models/estimate_line'
import InvoiceLine from '#models/invoice_line'
import { computeTotals, normalizeLines, type LineInput } from '#services/document_lines'

/**
 * Reemplaza todas las líneas de un presupuesto o invoice y devuelve los totales.
 */
export async function replaceLines(
  kind: 'estimate' | 'invoice',
  parentId: number,
  input: LineInput[],
  trx: TransactionClientContract
) {
  const lines = normalizeLines(input)
  if (kind === 'estimate') {
    await EstimateLine.query({ client: trx }).where('estimate_id', parentId).delete()
    await EstimateLine.createMany(
      lines.map((l) => ({ ...l, estimateId: parentId })),
      { client: trx }
    )
  } else {
    await InvoiceLine.query({ client: trx }).where('invoice_id', parentId).delete()
    await InvoiceLine.createMany(
      lines.map((l) => ({ ...l, invoiceId: parentId })),
      { client: trx }
    )
  }
  return computeTotals(lines)
}
