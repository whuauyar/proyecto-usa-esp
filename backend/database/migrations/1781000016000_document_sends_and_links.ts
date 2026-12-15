import { BaseSchema } from '@adonisjs/lucid/schema'

const KEYS = [
  'header_note',
  'terms',
  'payment_terms',
  'warranty',
  'notes',
  'footer',
  'reminder',
  'scope_intro',
  'responsibilities_client',
  'responsibilities_contractor',
  'termination',
  'timeline_note',
  'legal_notices',
  'signature_note',
]
const SEND_KEYS = ['email_subject', 'email_body', 'whatsapp_body']
const list = (keys: string[]) => keys.map((k) => `'${k}'`).join(', ')

/**
 * Envío de presupuestos e invoices por correo y WhatsApp:
 * - document_sends: registro de cada envío (canal, destinatarios, usuario, estado y error)
 * - document_links: enlaces públicos de solo lectura al PDF (token guardado como hash
 *   SHA-256, caducan y se pueden revocar)
 * - claves de plantilla email_subject, email_body y whatsapp_body en company_document_texts
 */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('document_sends', (table) => {
      table.increments('id').notNullable()
      table
        .integer('company_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('companies')
        .onDelete('CASCADE')
      table.string('document_type', 20).notNullable()
      table.jsonb('document_ids').notNullable()
      table
        .integer('customer_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('customers')
        .onDelete('SET NULL')
      table.string('channel', 20).notNullable()
      table.jsonb('recipients').notNullable()
      table.jsonb('cc').nullable()
      table.string('subject', 300).nullable()
      table
        .integer('user_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table.string('status', 20).notNullable()
      table.text('error').nullable()
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.index(['company_id', 'document_type'])
    })
    this.schema.raw(`
      ALTER TABLE document_sends ADD CONSTRAINT document_sends_document_type_check CHECK (document_type IN ('estimate', 'invoice'));
      ALTER TABLE document_sends ADD CONSTRAINT document_sends_channel_check CHECK (channel IN ('email', 'whatsapp'));
      ALTER TABLE document_sends ADD CONSTRAINT document_sends_status_check CHECK (status IN ('sent', 'failed', 'prepared'));
      CREATE INDEX document_sends_document_ids_idx ON document_sends USING GIN (document_ids);
    `)

    this.schema.createTable('document_links', (table) => {
      table.increments('id').notNullable()
      table
        .integer('company_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('companies')
        .onDelete('CASCADE')
      table.string('document_type', 20).notNullable()
      table.integer('document_id').unsigned().notNullable()
      table.string('token_hash', 64).notNullable().unique()
      table.timestamp('expires_at', { useTz: true }).notNullable()
      table.timestamp('revoked_at', { useTz: true }).nullable()
      table
        .integer('created_by')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.index(['company_id', 'document_type', 'document_id'])
    })
    this.schema.raw(`
      ALTER TABLE document_links ADD CONSTRAINT document_links_document_type_check CHECK (document_type IN ('estimate', 'invoice'));
      ALTER TABLE company_document_texts DROP CONSTRAINT IF EXISTS company_document_texts_key_check;
      ALTER TABLE company_document_texts ADD CONSTRAINT company_document_texts_key_check
        CHECK (key IN (${list([...KEYS, ...SEND_KEYS])}));
    `)
  }

  async down() {
    this.schema.raw(`
      DELETE FROM company_document_texts WHERE key IN (${list(SEND_KEYS)});
      ALTER TABLE company_document_texts DROP CONSTRAINT IF EXISTS company_document_texts_key_check;
      ALTER TABLE company_document_texts ADD CONSTRAINT company_document_texts_key_check
        CHECK (key IN (${list(KEYS)}));
    `)
    this.schema.dropTable('document_links')
    this.schema.dropTable('document_sends')
  }
}
