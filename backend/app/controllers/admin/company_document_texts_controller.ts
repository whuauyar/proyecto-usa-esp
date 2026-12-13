import type { HttpContext } from '@adonisjs/core/http'
import Company from '#models/company'
import CompanyDocumentText from '#models/company_document_text'
import DocumentTextsService from '#services/document_texts_service'
import { updateDocumentTextsValidator } from '#validators/document_text'

/**
 * Textos de documentos de cualquier empresa (solo superadmin).
 */
export default class CompanyDocumentTextsController {
  async index({ params }: HttpContext) {
    const company = await Company.findOrFail(params.id)
    const rows = await CompanyDocumentText.query().where('company_id', company.id).orderBy('id')
    return { data: DocumentTextsService.serialize(rows) }
  }

  async update(ctx: HttpContext) {
    const company = await Company.findOrFail(ctx.params.id)
    const { texts } = await ctx.request.validateUsing(updateDocumentTextsValidator)
    await DocumentTextsService.save(company.id, texts)
    return this.index(ctx)
  }
}
