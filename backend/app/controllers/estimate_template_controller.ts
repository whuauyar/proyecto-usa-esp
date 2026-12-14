import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import drive from '@adonisjs/drive/services/main'
import type { HttpContext } from '@adonisjs/core/http'
import vine, { errors as vineErrors } from '@vinejs/vine'
import { assertValidTemplate, renderEstimateXlsx, TemplateError } from '#services/estimate_xlsx'
import { attachment } from '#services/estimate_numbering'

const templateValidator = vine.create({
  file: vine.file({ size: '2mb', extnames: ['xlsx'] }),
})

/**
 * Plantilla Excel de presupuestos de la empresa (company_admin).
 * Sin plantilla propia se usa la integrada (BBB) o la genérica con el mismo formato.
 */
export default class EstimateTemplateController {
  async show({ tenant }: HttpContext) {
    return { data: { custom: Boolean(tenant.company.estimateTemplatePath) } }
  }

  async upload({ request, tenant }: HttpContext) {
    const { file } = await request.validateUsing(templateValidator)
    const bytes = await readFile(file.tmpPath!)
    try {
      await assertValidTemplate(bytes)
    } catch (err) {
      if (!(err instanceof TemplateError)) throw err
      throw new vineErrors.E_VALIDATION_ERROR([{ field: 'file', rule: 'xlsxTemplate', message: err.message }])
    }
    const company = tenant.company
    const previous = company.estimateTemplatePath
    const key = `companies/${company.id}/templates/estimate-${randomUUID()}.xlsx`
    await drive.use().put(key, bytes)
    company.estimateTemplatePath = key
    await company.save()
    if (previous && previous !== key) await drive.use().delete(previous).catch(() => {})
    return { data: { custom: true } }
  }

  async destroy({ tenant }: HttpContext) {
    const company = tenant.company
    if (company.estimateTemplatePath) {
      await drive.use().delete(company.estimateTemplatePath).catch(() => {})
      company.estimateTemplatePath = null
      await company.save()
    }
    return { data: { custom: false } }
  }

  /** Descarga la plantilla en uso (limpia, con los datos de la ficha) para editarla en Excel y volver a subirla */
  async download({ response, tenant }: HttpContext) {
    const bytes = await renderEstimateXlsx(tenant.company, null)
    response.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    response.header('Content-Disposition', attachment(`plantilla-presupuesto-${tenant.company.slug}.xlsx`))
    return response.send(bytes)
  }
}
