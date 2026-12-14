import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Acciones de presupuestos:
 * - estado 'void' (anulado) con motivo y fecha
 * - numeración temporal (BORR-0001) para las copias: number pasa a ser opcional.
 *   En PostgreSQL la restricción única (company_id, job_id, number) ya admite
 *   varios NULL, así que solo hace falta quitar el NOT NULL.
 * - copied_from_id para saber de qué presupuesto salió una copia
 * - plantilla Excel propia por empresa
 */
export default class extends BaseSchema {
  async up() {
    this.schema.raw('ALTER TABLE estimates DROP CONSTRAINT IF EXISTS estimates_status_check')
    this.schema.raw(
      "ALTER TABLE estimates ADD CONSTRAINT estimates_status_check CHECK (status IN ('draft','sent','approved','rejected','invoiced','void'))"
    )
    this.schema.alterTable('estimates', (table) => {
      table.integer('number').nullable().alter()
      table.integer('temp_number').nullable()
      table.integer('copied_from_id').unsigned().nullable().references('id').inTable('estimates').onDelete('SET NULL')
      table.text('void_reason').nullable()
      table.timestamp('voided_at').nullable()
      table.unique(['company_id', 'temp_number'])
    })
    this.schema.raw(
      'ALTER TABLE estimates ADD CONSTRAINT estimates_number_or_temp CHECK (number IS NOT NULL OR temp_number IS NOT NULL)'
    )
    this.schema.alterTable('companies', (table) => {
      table.string('estimate_template_path', 255).nullable()
    })
  }

  async down() {
    this.schema.alterTable('companies', (table) => {
      table.dropColumn('estimate_template_path')
    })
    this.schema.raw('ALTER TABLE estimates DROP CONSTRAINT IF EXISTS estimates_number_or_temp')
    this.schema.alterTable('estimates', (table) => {
      table.dropUnique(['company_id', 'temp_number'])
      table.dropColumn('voided_at')
      table.dropColumn('void_reason')
      table.dropColumn('copied_from_id')
      table.dropColumn('temp_number')
    })
    this.schema.raw("DELETE FROM estimates WHERE number IS NULL")
    this.schema.raw('ALTER TABLE estimates ALTER COLUMN number SET NOT NULL')
    this.schema.raw("UPDATE estimates SET status = 'rejected' WHERE status = 'void'")
    this.schema.raw('ALTER TABLE estimates DROP CONSTRAINT IF EXISTS estimates_status_check')
    this.schema.raw(
      "ALTER TABLE estimates ADD CONSTRAINT estimates_status_check CHECK (status IN ('draft','sent','approved','rejected','invoiced'))"
    )
  }
}
