import db from '@adonisjs/lucid/services/db'
import CompanyDocumentText from '#models/company_document_text'
import type { DocumentTextKey, DocumentType } from '#models/company_document_text'

export type DocumentTextInput = {
  documentType: DocumentType
  key: DocumentTextKey
  locale: 'es' | 'en'
  content?: string
}

/**
 * Lectura y guardado de los textos de documentos de UNA empresa.
 * El companyId siempre lo resuelve el servidor (ctx.tenant o la URL del
 * superadmin), nunca viene en el cuerpo de la petición.
 */
export default class DocumentTextsService {
  static serialize(rows: CompanyDocumentText[]) {
    return rows.map((row) => ({
      documentType: row.documentType,
      key: row.key,
      locale: row.locale,
      content: row.content,
      updatedAt: row.updatedAt,
    }))
  }

  /**
   * Inserta o actualiza cada texto; un content vacío lo elimina.
   */
  static async save(companyId: number, items: DocumentTextInput[]) {
    await db.transaction(async (trx) => {
      for (const item of items) {
        const content = item.content?.trim() ?? ''
        if (!content) {
          await CompanyDocumentText.query({ client: trx })
            .where('company_id', companyId)
            .where('document_type', item.documentType)
            .where('key', item.key)
            .where('locale', item.locale)
            .delete()
          continue
        }
        await CompanyDocumentText.updateOrCreate(
          { companyId, documentType: item.documentType, key: item.key, locale: item.locale },
          { content },
          { client: trx }
        )
      }
    })
  }
}
