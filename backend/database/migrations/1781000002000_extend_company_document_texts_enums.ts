import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Añade el tipo de documento 'estimate' (presupuesto) y la clave 'reminder'.
 */
export default class extends BaseSchema {
  protected tableName = 'company_document_texts'

  async up() {
    this.schema.raw(`
      ALTER TABLE company_document_texts DROP CONSTRAINT IF EXISTS company_document_texts_document_type_check;
      ALTER TABLE company_document_texts ADD CONSTRAINT company_document_texts_document_type_check
        CHECK (document_type IN ('estimate', 'invoice', 'pre_contract', 'contract'));
      ALTER TABLE company_document_texts DROP CONSTRAINT IF EXISTS company_document_texts_key_check;
      ALTER TABLE company_document_texts ADD CONSTRAINT company_document_texts_key_check
        CHECK (key IN ('header_note', 'terms', 'payment_terms', 'warranty', 'notes', 'footer', 'reminder'));
    `)
  }

  async down() {
    this.schema.raw(`
      DELETE FROM company_document_texts WHERE document_type = 'estimate' OR key = 'reminder';
      ALTER TABLE company_document_texts DROP CONSTRAINT IF EXISTS company_document_texts_document_type_check;
      ALTER TABLE company_document_texts ADD CONSTRAINT company_document_texts_document_type_check
        CHECK (document_type IN ('invoice', 'pre_contract', 'contract'));
      ALTER TABLE company_document_texts DROP CONSTRAINT IF EXISTS company_document_texts_key_check;
      ALTER TABLE company_document_texts ADD CONSTRAINT company_document_texts_key_check
        CHECK (key IN ('header_note', 'terms', 'payment_terms', 'warranty', 'notes', 'footer'));
    `)
  }
}
