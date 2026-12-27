import hash from '@adonisjs/core/services/hash'
import logger from '@adonisjs/core/services/logger'
import type { HttpContext } from '@adonisjs/core/http'
import vine from '@vinejs/vine'
import Company from '#models/company'
import AppError from '#exceptions/app_error'
import { fieldError } from '#services/account_service'
import { attachment } from '#services/estimate_numbering'
import {
  countMissingPhotos,
  createBackup,
  currentCounts,
  inspectBackup,
  listSafetyCopies,
  readSafetyCopy,
  restoreBackup,
} from '#services/company_backup'

// Sin extensión obligatoria: Safari descomprime el .gz al descargarlo. El contenido se valida entero.
const fileValidator = vine.create({ file: vine.file({ size: '40mb' }) })
const restoreValidator = vine.create({
  file: vine.file({ size: '40mb' }),
  currentPassword: vine.string(),
})

/**
 * Backup de una empresa. Su admin solo puede descargarlo (/company/backup); el superadmin
 * también restaura (/admin/companies/:id/backup).
 */
export default class CompanyBackupsController {
  /** ctx.tenant solo existe en las rutas del panel de empresa */
  private company(ctx: HttpContext) {
    return ctx.tenant?.company ?? Company.findOrFail(ctx.params.id)
  }

  private send({ response }: HttpContext, name: string, bytes: Uint8Array) {
    response.header('Content-Type', 'application/octet-stream')
    response.header('Content-Disposition', attachment(name))
    response.header('Cache-Control', 'no-store')
    return response.send(Buffer.from(bytes))
  }

  async download(ctx: HttpContext) {
    const company = await this.company(ctx)
    const { name, bytes } = await createBackup(company)
    const userId = ctx.auth.getUserOrFail().id
    logger.info({ userId, companyId: company.id, size: bytes.length }, 'company backup downloaded')
    return this.send(ctx, name, bytes)
  }

  async safetyCopies(ctx: HttpContext) {
    const company = await this.company(ctx)
    return { data: await listSafetyCopies(company.id) }
  }

  async downloadSafetyCopy(ctx: HttpContext) {
    const company = await this.company(ctx)
    const name = String(ctx.params.name)
    const bytes = await readSafetyCopy(company.id, name)
    if (!bytes) throw new AppError('E_ROW_NOT_FOUND', 404)
    return this.send(ctx, name, bytes)
  }

  /** Comprueba el archivo y dice qué contiene, sin cambiar nada */
  async inspect(ctx: HttpContext) {
    const company = await this.company(ctx)
    const { file } = await ctx.request.validateUsing(fileValidator)
    const { photoPaths, ...summary } = await inspectBackup(file.tmpPath!, company.id)
    return {
      data: {
        ...summary,
        current: await currentCounts(company.id),
        missingPhotos: await countMissingPhotos(company.id, photoPaths),
      },
    }
  }

  /** Reemplaza los datos de esta empresa; las demás no cambian. Pide la contraseña */
  async restore(ctx: HttpContext) {
    const company = await this.company(ctx)
    const user = ctx.auth.getUserOrFail()
    const { file, currentPassword } = await ctx.request.validateUsing(restoreValidator)
    if (!(await hash.verify(user.password, currentPassword))) {
      throw fieldError('currentPassword', 'currentPassword')
    }
    logger.warn({ userId: user.id, companyId: company.id }, 'company restore requested')
    const { createdAt, safetyCopy } = await restoreBackup(file.tmpPath!, company.id)
    return { data: { createdAt, safetyCopy } }
  }
}
