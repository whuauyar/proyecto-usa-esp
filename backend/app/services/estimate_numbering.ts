import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import type { DateTime } from 'luxon'

type Numbered = { number: number | null; tempNumber: number | null; issueDate: DateTime }

/** Etiqueta visible: el número definitivo o la numeración temporal "BORR-0001" */
export function estimateLabel(e: Pick<Numbered, 'number' | 'tempNumber'>) {
  if (e.number !== null && e.number !== undefined) return String(e.number)
  return `BORR-${String(e.tempNumber ?? 0).padStart(4, '0')}`
}

/** Nombre de archivo con el patrón de BBB: MM-DD-YYYY-Presp-{número}.ext */
export function estimateFileName(e: Numbered, ext: 'pdf' | 'xlsx') {
  return `${e.issueDate.toFormat('MM-dd-yyyy')}-Presp-${estimateLabel(e)}.${ext}`
}

/** Siguiente número temporal de la empresa (BORR-0001, 0002, …) */
export async function nextTempNumber(companyId: number, trx?: TransactionClientContract) {
  const row = await (trx ?? db)
    .from('estimates')
    .where('company_id', companyId)
    .max('temp_number as max')
    .first()
  return Number(row?.max ?? 0) + 1
}

/** Content-Disposition seguro (ASCII + filename* en UTF-8) */
export function attachment(fileName: string, inline = false) {
  const ascii = fileName.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_')
  return `${inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`
}
