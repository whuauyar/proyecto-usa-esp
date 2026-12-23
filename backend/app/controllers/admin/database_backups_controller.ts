import hash from '@adonisjs/core/services/hash'
import logger from '@adonisjs/core/services/logger'
import drive from '@adonisjs/drive/services/main'
import type { HttpContext } from '@adonisjs/core/http'
import vine from '@vinejs/vine'
import AppError from '#exceptions/app_error'
import { fieldError } from '#services/account_service'
import { attachment } from '#services/estimate_numbering'
import {
  createBackup,
  currentCounts,
  inspectBackup,
  listSafetyCopies,
  restoreBackup,
  SAFETY_NAME,
  SAFETY_PREFIX,
} from '#services/database_backup'

// Sin extensión obligatoria: Safari descomprime el .gz al descargarlo. El contenido se valida entero.
const fileValidator = vine.create({ file: vine.file({ size: '40mb' }) })
const restoreValidator = vine.create({
  file: vine.file({ size: '40mb' }),
  currentPassword: vine.string(),
})

/**
 * Superadmin → "Backup": descargar toda la base de datos y restaurarla desde un archivo.
 */
export default class DatabaseBackupsController {
  async show() {
    return { data: { counts: await currentCounts(), safetyCopies: await listSafetyCopies() } }
  }

  private send({ response }: HttpContext, name: string, bytes: Uint8Array) {
    response.header('Content-Type', 'application/octet-stream')
    response.header('Content-Disposition', attachment(name))
    response.header('Cache-Control', 'no-store')
    return response.send(Buffer.from(bytes))
  }

  async download(ctx: HttpContext) {
    const { name, bytes } = await createBackup()
    logger.info(
      { userId: ctx.auth.getUserOrFail().id, size: bytes.length },
      'database backup downloaded'
    )
    return this.send(ctx, name, bytes)
  }

  async downloadSafetyCopy(ctx: HttpContext) {
    const name = String(ctx.params.name)
    const key = `${SAFETY_PREFIX}/${name}`
    if (!SAFETY_NAME.test(name) || !(await drive.use().exists(key))) {
      throw new AppError('E_ROW_NOT_FOUND', 404)
    }
    return this.send(ctx, name, await drive.use().getBytes(key))
  }

  /** Comprueba el archivo y dice qué contiene, sin cambiar nada */
  async inspect({ request, auth }: HttpContext) {
    const { file } = await request.validateUsing(fileValidator)
    const { superadmins, ...summary } = await inspectBackup(file.tmpPath!)
    return {
      data: {
        ...summary,
        current: await currentCounts(),
        includesYou: superadmins.includes(auth.getUserOrFail().email),
      },
    }
  }

  /** Reemplaza todos los datos. Pide la contraseña y cierra la sesión de todos */
  async restore({ request, auth }: HttpContext) {
    const user = auth.getUserOrFail()
    const { file, currentPassword } = await request.validateUsing(restoreValidator)
    if (!(await hash.verify(user.password, currentPassword))) {
      throw fieldError('currentPassword', 'currentPassword')
    }
    logger.warn({ userId: user.id }, 'database restore requested')
    const { createdAt, counts, safetyCopy } = await restoreBackup(file.tmpPath!)
    return { data: { createdAt, counts, safetyCopy } }
  }
}
