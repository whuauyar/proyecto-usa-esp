import { BaseSchema } from '@adonisjs/lucid/schema'
import { codeToNumber, numberToCode } from '#services/customer_codes'

/**
 * Customer ID autogenerado: los clientes que no tienen código reciben el siguiente
 * de su empresa ("1.001", "1.002", …), en orden de creación.
 */
export default class extends BaseSchema {
  async up() {
    this.defer(async (db) => {
      const rows: { id: number; company_id: number; external_code: string | null }[] = await db
        .from('customers')
        .select('id', 'company_id', 'external_code')
        .orderBy('id')
      const max = new Map<number, number>()
      for (const r of rows) {
        const n = codeToNumber(r.external_code)
        if (n !== null) max.set(r.company_id, Math.max(max.get(r.company_id) ?? 1000, n))
      }
      for (const r of rows) {
        if (r.external_code && r.external_code.trim() !== '') continue
        const next = (max.get(r.company_id) ?? 1000) + 1
        max.set(r.company_id, next)
        await db.from('customers').where('id', r.id).update({ external_code: numberToCode(next) })
      }
    })
  }

  async down() {
    // Los códigos asignados se conservan
  }
}
