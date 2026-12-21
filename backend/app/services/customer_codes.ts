import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'

/**
 * Customer ID autogenerado por empresa, con el formato de los Excel de BBB:
 * "1.001", "1.002", … "1.999", "2.000". Se toma el mayor código con ese formato
 * y se suma uno; los códigos con otro formato no cuentan.
 */
const CODE = /^(\d+)\.(\d{3})$/

export const codeToNumber = (code: string | null | undefined) => {
  const m = code ? CODE.exec(code.trim()) : null
  return m ? Number(m[1]) * 1000 + Number(m[2]) : null
}

export const numberToCode = (n: number) => `${Math.floor(n / 1000)}.${String(n % 1000).padStart(3, '0')}`

export async function nextCustomerCode(companyId: number, trx?: TransactionClientContract) {
  const rows: { external_code: string | null }[] = await (trx ?? db)
    .from('customers')
    .where('company_id', companyId)
    .whereNotNull('external_code')
    .select('external_code')
  const max = rows.reduce((m, r) => Math.max(m, codeToNumber(r.external_code) ?? 0), 1000)
  return numberToCode(max + 1)
}
