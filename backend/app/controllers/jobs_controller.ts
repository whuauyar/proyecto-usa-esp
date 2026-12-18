import { randomUUID } from 'node:crypto'
import db from '@adonisjs/lucid/services/db'
import type { HttpContext } from '@adonisjs/core/http'
import drive from '@adonisjs/drive/services/main'
import Job from '#models/job'
import JobPhoto from '#models/job_photo'
import Estimate from '#models/estimate'
import AppError from '#exceptions/app_error'
import { findForTenant, forTenant } from '#helpers/tenant'
import { jobJson, photoJson } from '#serializers/business'
import {
  createJobValidator,
  deletePhotosValidator,
  jobPhotoValidator,
  reorderPhotosValidator,
  replacePhotoValidator,
  updateJobPhotoValidator,
  updateJobValidator,
} from '#validators/business'
import { processUploadedImage } from '#services/image_processing'
import { deletePhotoFiles, generateVariants } from '#services/image_variants'
import logger from '@adonisjs/core/services/logger'
import { fieldError } from '#services/account_service'
import { requestLocale, t } from '#i18n/index'

export default class JobsController {
  async index(ctx: HttpContext) {
    const query = forTenant(Job.query(), ctx).preload('customer').orderBy('name')
    const customerId = ctx.request.input('customerId')
    if (customerId) query.where('customer_id', customerId)
    return { data: (await query).map(jobJson) }
  }

  async store(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(createJobValidator, {
      meta: { companyId: ctx.tenant.companyId },
    })
    const job = await Job.create({ ...payload, companyId: ctx.tenant.companyId })
    await job.load('customer')
    ctx.response.status(201)
    return { data: jobJson(job) }
  }

  async show(ctx: HttpContext) {
    const job = await findForTenant(Job, ctx, ctx.params.id)
    await job.load('customer')
    await job.load('photos')
    return { data: jobJson(job) }
  }

  async update(ctx: HttpContext) {
    const job = await findForTenant(Job, ctx, ctx.params.id)
    const payload = await ctx.request.validateUsing(updateJobValidator, {
      meta: { companyId: ctx.tenant.companyId, id: job.id },
    })
    if (payload.coverPhotoId) {
      const own = await JobPhoto.query()
        .where('id', payload.coverPhotoId)
        .where('job_id', job.id)
        .first()
      if (!own) throw fieldError('coverPhotoId', 'exists')
    }
    job.merge(payload)
    await job.save()
    await job.load('customer')
    return { data: jobJson(job) }
  }

  async destroy(ctx: HttpContext) {
    const job = await findForTenant(Job, ctx, ctx.params.id)
    if (await Estimate.query().where('job_id', job.id).first()) throw new AppError('E_IN_USE', 409)
    await job.load('photos')
    for (const photo of job.photos) await deletePhotoFiles(photo.path)
    await job.delete()
    return { message: t(requestLocale(ctx), 'DELETED') }
  }

  // ---------- Fotos ----------

  private findPhoto(ctx: HttpContext) {
    return forTenant(JobPhoto.query(), ctx)
      .where('job_id', ctx.params.id)
      .where('id', ctx.params.photoId)
      .firstOrFail()
  }

  /**
   * Procesa la foto (sharp), la guarda en el almacenamiento con sus versiones reducidas
   * y devuelve la clave. Si las variantes fallan, la foto se guarda igual (se sirve el original).
   */
  private async savePhotoFile(job: Job, file: { tmpPath?: string; extname?: string }) {
    const processed = await processUploadedImage(file.tmpPath!, file.extname ?? '')
    const key = `companies/${job.companyId}/jobs/${job.id}/photo-${randomUUID()}.${processed.ext}`
    await drive.use().put(key, processed.buffer, { contentType: processed.contentType })
    let hasVariants = false
    try {
      await generateVariants(key, processed.buffer)
      hasVariants = true
    } catch (error) {
      logger.warn({ err: error, key }, 'no se pudieron generar las variantes de la foto')
    }
    return { key, hasVariants }
  }

  /**
   * POST /jobs/:id/photos (una foto por petición, para mostrar el progreso de cada una).
   * Con `position` se inserta ahí y las siguientes se desplazan; sin ella va al final.
   */
  async storePhoto(ctx: HttpContext) {
    const job = await findForTenant(Job, ctx, ctx.params.id)
    const { photo, caption, captionEs, isPublic, position } =
      await ctx.request.validateUsing(jobPhotoValidator)
    const { key, hasVariants } = await this.savePhotoFile(job, photo)
    try {
      const created = await db.transaction(async (trx) => {
        const last = await trx
          .from('job_photos')
          .where('job_id', job.id)
          .max('position as max')
          .first()
        const end = Number(last?.max ?? 0) + 1
        const at = position && position < end ? position : end
        if (at < end) {
          await trx
            .from('job_photos')
            .where('job_id', job.id)
            .where('position', '>=', at)
            .increment('position', 1)
        }
        return JobPhoto.create(
          {
            companyId: job.companyId,
            jobId: job.id,
            path: key,
            hasVariants,
            caption: caption ?? null,
            captionEs: captionEs ?? null,
            isPublic: isPublic ?? false,
            position: at,
          },
          { client: trx }
        )
      })
      ctx.response.status(201)
      return { data: photoJson(created) }
    } catch (error) {
      await deletePhotoFiles(key)
      throw error
    }
  }

  /**
   * POST /jobs/:id/photos/:photoId/replace: cambia solo el archivo. Conserva id, posición,
   * categoría, pies y la marca de pública; borra el archivo anterior.
   */
  async replacePhoto(ctx: HttpContext) {
    const photo = await this.findPhoto(ctx)
    const job = await findForTenant(Job, ctx, ctx.params.id)
    const { photo: file } = await ctx.request.validateUsing(replacePhotoValidator)
    const { key, hasVariants } = await this.savePhotoFile(job, file)
    const previous = photo.path
    photo.path = key
    photo.hasVariants = hasVariants
    await photo.save()
    await deletePhotoFiles(previous)
    return { data: photoJson(photo) }
  }

  /** POST /jobs/:id/photos/reorder { ids }: el orden de la galería (posición 1..n) */
  async reorderPhotos(ctx: HttpContext) {
    const job = await findForTenant(Job, ctx, ctx.params.id)
    const { ids } = await ctx.request.validateUsing(reorderPhotosValidator)
    const own = await JobPhoto.query()
      .where('job_id', job.id)
      .select('id')
      .orderBy('position')
      .orderBy('id')
    const ownIds = new Set(own.map((p) => p.id))
    if (ids.some((id) => !ownIds.has(id))) throw fieldError('ids', 'exists')
    // Las que no vengan en la lista quedan detrás, en su orden actual
    const order = [...ids, ...own.map((p) => p.id).filter((id) => !ids.includes(id))]
    await db.transaction(async (trx) => {
      for (const [index, id] of order.entries()) {
        await trx
          .from('job_photos')
          .where('job_id', job.id)
          .where('id', id)
          .update({ position: index + 1 })
      }
    })
    await job.load('photos')
    return { data: job.photos.map(photoJson) }
  }

  async updatePhoto(ctx: HttpContext) {
    const photo = await this.findPhoto(ctx)
    const { jobId, ...changes } = await ctx.request.validateUsing(updateJobPhotoValidator, {
      meta: { companyId: ctx.tenant.companyId },
    })
    photo.merge(changes)
    if (jobId && jobId !== photo.jobId) {
      // Mover a otra obra de la misma empresa: va al final de la galería
      const last = await JobPhoto.query().where('job_id', jobId).max('position as max').first()
      photo.jobId = jobId
      photo.position = Number(last?.$extras.max ?? 0) + 1
    }
    await photo.save()
    return { data: photoJson(photo) }
  }

  async destroyPhoto(ctx: HttpContext) {
    const photo = await this.findPhoto(ctx)
    await deletePhotoFiles(photo.path)
    await photo.delete()
    return { message: t(requestLocale(ctx), 'DELETED') }
  }

  /** POST /photos/delete { photoIds }: borrado múltiple (filas y archivos) de la empresa */
  async destroyPhotos(ctx: HttpContext) {
    const { photoIds } = await ctx.request.validateUsing(deletePhotosValidator, {
      meta: { companyId: ctx.tenant.companyId },
    })
    const photos = await forTenant(JobPhoto.query(), ctx).whereIn('id', photoIds)
    await JobPhoto.query()
      .where('company_id', ctx.tenant.companyId)
      .whereIn('id', photoIds)
      .delete()
    for (const photo of photos) await deletePhotoFiles(photo.path)
    return { data: { deleted: photos.length }, message: t(requestLocale(ctx), 'DELETED') }
  }

  /**
   * GET /job-photos/:id/file?signature=... (URL firmada, sin token)
   */
  async photoFile({ request, params, response }: HttpContext) {
    if (!request.hasValidSignature()) throw AppError.forbidden()
    const photo = await JobPhoto.findOrFail(params.id)
    const bytes = await drive.use().getBytes(photo.path)
    response.header('Content-Type', photo.contentType)
    response.header('X-Content-Type-Options', 'nosniff')
    response.header('Content-Security-Policy', "default-src 'none'; sandbox")
    response.header('Cross-Origin-Resource-Policy', 'cross-origin')
    response.header('Cache-Control', 'private, max-age=3600')
    return response.send(Buffer.from(bytes))
  }
}
