import type { HttpContext } from '@adonisjs/core/http'
import CompanyDocumentText from '#models/company_document_text'
import DocumentTextsService from '#services/document_texts_service'
import { updateDocumentTextsValidator } from '#validators/document_text'
import { forTenant } from '#helpers/tenant'

/**
 * Textos de documentos de la empresa del usuario (company_admin).
 * La empresa sale de ctx.tenant: no se puede leer ni editar otra.
 */
export default class DocumentTextsController {
  async index(ctx: HttpContext) {
    const rows = await forTenant(CompanyDocumentText.query(), ctx).orderBy('id')
    return { data: DocumentTextsService.serialize(rows) }
  }

  async update(ctx: HttpContext) {
    const { texts } = await ctx.request.validateUsing(updateDocumentTextsValidator)
    await DocumentTextsService.save(ctx.tenant.companyId, texts)
    return this.index(ctx)
  }
}
