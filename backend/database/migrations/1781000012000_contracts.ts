import { BaseSchema } from '@adonisjs/lucid/schema'

const OLD_KEYS = ['header_note', 'terms', 'payment_terms', 'warranty', 'notes', 'footer', 'reminder']
const CONTRACT_KEYS = [
  'scope_intro',
  'responsibilities_client',
  'responsibilities_contractor',
  'termination',
  'timeline_note',
  'legal_notices',
  'signature_note',
]
const list = (keys: string[]) => keys.map((k) => `'${k}'`).join(', ')

/**
 * Pre-contratos y contratos de obra:
 * - contracts (kind pre_contract | contract) con datos de cliente y contratista copiados
 *   al emitir, cláusulas copiadas (snapshot) y numeración PC-0001 / C-0001 o temporal
 * - contract_payments: depósito, pagos de avance y pago final
 * - nuevas claves de cláusulas en company_document_texts
 * - companies.registration_number (Contractors' Registration and Licensing Board de RI)
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('companies', (table) => {
      table.string('registration_number', 50).nullable()
    })

    this.schema.raw(`
      ALTER TABLE company_document_texts DROP CONSTRAINT IF EXISTS company_document_texts_key_check;
      ALTER TABLE company_document_texts ADD CONSTRAINT company_document_texts_key_check
        CHECK (key IN (${list([...OLD_KEYS, ...CONTRACT_KEYS])}));
    `)

    this.schema.createTable('contracts', (table) => {
      table.increments('id')
      table.integer('company_id').unsigned().notNullable().references('id').inTable('companies').onDelete('CASCADE')
      table.enum('kind', ['pre_contract', 'contract']).notNullable()
      table.integer('customer_id').unsigned().nullable().references('id').inTable('customers').onDelete('SET NULL')
      table.integer('job_id').unsigned().nullable().references('id').inTable('jobs').onDelete('SET NULL')
      table.integer('estimate_id').unsigned().nullable().references('id').inTable('estimates').onDelete('SET NULL')
      table.integer('from_contract_id').unsigned().nullable().references('id').inTable('contracts').onDelete('SET NULL')
      table.integer('copied_from_id').unsigned().nullable().references('id').inTable('contracts').onDelete('SET NULL')
      table.integer('number').nullable()
      table.integer('temp_number').nullable()
      table.date('contract_date').notNullable()
      table.string('client_name', 200).nullable()
      table.string('client_phone', 30).nullable()
      table.string('client_address', 300).nullable()
      table.string('contractor_name', 200).nullable()
      table.string('contractor_phone', 30).nullable()
      table.string('contractor_address', 300).nullable()
      table.string('contractor_registration', 50).nullable()
      table.text('scope_description').nullable()
      table.decimal('total_price', 12, 2).nullable()
      table.date('start_date').nullable()
      table.date('end_date').nullable()
      table.integer('termination_notice_days').nullable()
      table.jsonb('clauses').nullable()
      table.enum('status', ['draft', 'sent', 'signed', 'void']).notNullable().defaultTo('draft')
      table.date('signed_at').nullable()
      table.text('void_reason').nullable()
      table.timestamp('voided_at', { useTz: true }).nullable()
      table.enum('locale', ['es', 'en']).notNullable().defaultTo('en')
      table.text('notes').nullable()
      table.timestamp('created_at', { useTz: true })
      table.timestamp('updated_at', { useTz: true })

      table.unique(['company_id', 'kind', 'number'])
      table.unique(['company_id', 'kind', 'temp_number'])
      table.index(['company_id', 'kind', 'status'])
    })
    this.schema.raw(
      'ALTER TABLE contracts ADD CONSTRAINT contracts_number_or_temp CHECK (number IS NOT NULL OR temp_number IS NOT NULL)'
    )

    this.schema.createTable('contract_payments', (table) => {
      table.increments('id')
      table.integer('contract_id').unsigned().notNullable().references('id').inTable('contracts').onDelete('CASCADE')
      table.enum('kind', ['deposit', 'progress', 'final']).notNullable()
      table.decimal('amount', 12, 2).notNullable()
      table.decimal('percent', 6, 2).nullable()
      table.string('milestone', 200).nullable()
      table.string('due_condition', 200).nullable()
      table.integer('position').notNullable().defaultTo(0)
      table.index(['contract_id', 'position'])
    })
  }

  async down() {
    this.schema.dropTable('contract_payments')
    this.schema.dropTable('contracts')
    this.schema.raw(`
      DELETE FROM company_document_texts WHERE key IN (${list(CONTRACT_KEYS)});
      ALTER TABLE company_document_texts DROP CONSTRAINT IF EXISTS company_document_texts_key_check;
      ALTER TABLE company_document_texts ADD CONSTRAINT company_document_texts_key_check
        CHECK (key IN (${list(OLD_KEYS)}));
    `)
    this.schema.alterTable('companies', (table) => {
      table.dropColumn('registration_number')
    })
  }
}
