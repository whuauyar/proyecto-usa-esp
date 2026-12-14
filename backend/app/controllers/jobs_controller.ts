import { randomUUID } from 'node:crypto'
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
  jobPhotoValidator,
  updateJobPhotoValidator,
  updateJobValidator,
} from '#validators/business'
import { requestLocale, t } from '#i18n/index'

const PHOTO_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}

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
    job.merge(payload)
    await job.save()
    await job.load('customer')
    return { data: jobJson(job) }
  }

  async destroy(ctx: HttpContext) {
    const job = await findForTenant(Job, ctx, ctx.params.id)
    if (await Estimate.query().where('job_id', job.id).first()) throw new AppError('E_IN_USE', 409)
    await job.load('photos')
    for (const photo of job.photos) await drive.use().delete(photo.path).catch(() => {})
    await job.delete()
    return { message: t(requestLocale(ctx), 'DELETED') }
  }

  // ---------- Fotos ----------

  async storePhoto(ctx: HttpContext) {
    const job = await findForTenant(Job, ctx, ctx.params.id)
    const { photo, caption, isPublic } = await ctx.request.validateUsing(jobPhotoValidator)
    const ext = (photo.extname ?? 'jpg').toLowerCase().replace('jpeg', 'jpg')
    const key = `companies/${job.companyId}/jobs/${job.id}/photo-${randomUUID()}.${ext}`
    await photo.moveToDisk(key)
    const last = await JobPhoto.query().where('job_id', job.id).max('position as max').first()
    const created = await JobPhoto.create({
      companyId: job.companyId,
      jobId: job.id,
      path: key,
      caption: caption ?? null,
      isPublic: isPublic ?? false,
      position: Number(last?.$extras.max ?? 0) + 1,
    })
    ctx.response.status(201)
    return { data: photoJson(created) }
  }

  async updatePhoto(ctx: HttpContext) {
    const photo = await forTenant(JobPhoto.query(), ctx)
      .where('job_id', ctx.params.id)
      .where('id', ctx.params.photoId)
      .firstOrFail()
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
    const photo = await forTenant(JobPhoto.query(), ctx)
      .where('job_id', ctx.params.id)
      .where('id', ctx.params.photoId)
      .firstOrFail()
    await drive.use().delete(photo.path).catch(() => {})
    await photo.delete()
    return { message: t(requestLocale(ctx), 'DELETED') }
  }

  /**
   * GET /job-photos/:id/file?signature=... (URL firmada, sin token)
   */
  async photoFile({ request, params, response }: HttpContext) {
    if (!request.hasValidSignature()) throw AppError.forbidden()
    const photo = await JobPhoto.findOrFail(params.id)
    const ext = photo.path.split('.').pop()!.toLowerCase()
    const bytes = await drive.use().getBytes(photo.path)
    response.header('Content-Type', PHOTO_TYPES[ext] ?? 'application/octet-stream')
    response.header('X-Content-Type-Options', 'nosniff')
    response.header('Content-Security-Policy', "default-src 'none'; sandbox")
    response.header('Cross-Origin-Resource-Policy', 'cross-origin')
    response.header('Cache-Control', 'private, max-age=3600')
    return response.send(Buffer.from(bytes))
  }
}
