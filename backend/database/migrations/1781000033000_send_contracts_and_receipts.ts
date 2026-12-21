import { BaseSchema } from '@adonisjs/lucid/schema'

/** Contratos y recibos también se envían por correo/WhatsApp (historial y enlaces públicos) */
export default class extends BaseSchema {
  async up() {
    this.schema.raw(`
      ALTER TABLE document_sends DROP CONSTRAINT IF EXISTS document_sends_document_type_check;
      ALTER TABLE document_sends ADD CONSTRAINT document_sends_document_type_check
        CHECK (document_type IN ('estimate', 'invoice', 'contract', 'receipt'));
      ALTER TABLE document_links DROP CONSTRAINT IF EXISTS document_links_document_type_check;
      ALTER TABLE document_links ADD CONSTRAINT document_links_document_type_check
        CHECK (document_type IN ('estimate', 'invoice', 'contract', 'receipt'));
    `)
  }

  async down() {
    this.schema.raw(`
      DELETE FROM document_sends WHERE document_type IN ('contract', 'receipt');
      DELETE FROM document_links WHERE document_type IN ('contract', 'receipt');
      ALTER TABLE document_sends DROP CONSTRAINT IF EXISTS document_sends_document_type_check;
      ALTER TABLE document_sends ADD CONSTRAINT document_sends_document_type_check
        CHECK (document_type IN ('estimate', 'invoice'));
      ALTER TABLE document_links DROP CONSTRAINT IF EXISTS document_links_document_type_check;
      ALTER TABLE document_links ADD CONSTRAINT document_links_document_type_check
        CHECK (document_type IN ('estimate', 'invoice'));
    `)
  }
}
