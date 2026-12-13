import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import drive from '@adonisjs/drive/services/main'
import type { HttpContext } from '@adonisjs/core/http'
import { errors as vineErrors } from '@vinejs/vine'
import Company from '#models/company'
import { logoValidator } from '#validators/logo'
import { isSafeSvg } from '#helpers/svg'
import CompanyTransformer from '#transformers/company_transformer'

const CONTENT_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
}

export default class LogosController {
  /**
   * POST /admin/companies/:id/logo (multipart, campo "logo") — superadmin
   */
  async store({ params, request, serialize }: HttpContext) {
    const company = await Company.findOrFail(params.id)
    const { logo } = await request.validateUsing(logoValidator)
    const ext = (logo.extname ?? '').toLowerCase()

    if (ext === 'svg') {
      const content = await readFile(logo.tmpPath!, 'utf8')
      if (!isSafeSvg(content)) {
        throw new vineErrors.E_VALIDATION_ERROR([
          { field: 'logo', rule: 'svgUnsafe', message: 'Unsafe SVG' },
        ])
      }
    }

    const previous = company.logoPath
    const key = `companies/${company.id}/logo-${randomUUID()}.${ext === 'jpeg' ? 'jpg' : ext}`
    await logo.moveToDisk(key)

    company.logoPath = key
    await company.save()

    if (previous && previous !== key) {
      await drive
        .use()
        .delete(previous)
        .catch(() => {})
    }

    return serialize(CompanyTransformer.transform(company))
  }

  /**
   * DELETE /admin/companies/:id/logo — superadmin
   */
  async destroy({ params, serialize }: HttpContext) {
    const company = await Company.findOrFail(params.id)
    if (company.logoPath) {
      await drive
        .use()
        .delete(company.logoPath)
        .catch(() => {})
      company.logoPath = null
      await company.save()
    }
    return serialize(CompanyTransformer.transform(company))
  }

  /**
   * GET /companies/:id/logo — público (lo usarán también la página pública y
   * los PDFs). Se sirve con cabeceras que impiden ejecutar código en un SVG.
   */
  async show({ params, response }: HttpContext) {
    const company = await Company.findOrFail(params.id)
    if (!company.logoPath) return response.notFound({ errors: [{ code: 'E_ROW_NOT_FOUND' }] })

    const ext = company.logoPath.split('.').pop()!.toLowerCase()
    const bytes = await drive.use().getBytes(company.logoPath)

    response.header('Content-Type', CONTENT_TYPES[ext] ?? 'application/octet-stream')
    response.header('X-Content-Type-Options', 'nosniff')
    response.header(
      'Content-Security-Policy',
      "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox"
    )
    response.header('Cross-Origin-Resource-Policy', 'cross-origin')
    response.header('Content-Disposition', `inline; filename="logo.${ext}"`)
    response.header('Cache-Control', 'public, max-age=31536000, immutable')
    return response.send(Buffer.from(bytes))
  }
}
