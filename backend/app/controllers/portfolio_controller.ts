import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import string from '@adonisjs/core/helpers/string'
import PortfolioCategory from '#models/portfolio_category'
import JobPhoto from '#models/job_photo'
import { findForTenant, forTenant } from '#helpers/tenant'
import { photoJson } from '#serializers/business'
import {
  bulkPhotosValidator,
  createCategoryValidator,
  reorderCategoriesValidator,
  portfolioPhotoValidator,
  updateCategoryValidator,
  updatePortfolioPhotoValidator,
} from '#validators/portfolio'
import { deletePhotoFiles } from '#services/image_variants'
import { savePhotoFile } from '#services/photo_storage'
import { requestLocale, t } from '#i18n/index'

export function categoryJson(c: PortfolioCategory) {
  return {
    id: c.id,
    nameEs: c.nameEs,
    nameEn: c.nameEn,
    slug: c.slug,
    position: c.position,
    isActive: c.isActive,
  }
}

/** Slug único dentro de la empresa (interior, interior-2, ...) */
async function uniqueSlug(companyId: number, name: string, exceptId?: number) {
  const base = string.slug(name, { lower: true, strict: true }).slice(0, 70) || 'categoria'
  let candidate = base
  for (let i = 2; ; i++) {
    const q = PortfolioCategory.query().where('company_id', companyId).where('slug', candidate)
    if (exceptId) q.whereNot('id', exceptId)
    if (!(await q.first())) return candidate
    candidate = `${base}-${i}`
  }
}

/**
 * Portafolio del company_admin: categorías y asignación masiva de fotos.
 */
export default class PortfolioController {
  async categories(ctx: HttpContext) {
    const list = await forTenant(PortfolioCategory.query(), ctx).orderBy('position').orderBy('id')
    return { data: list.map(categoryJson) }
  }

  async storeCategory(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(createCategoryValidator)
    const companyId = ctx.tenant.companyId
    const last = await PortfolioCategory.query().where('company_id', companyId).max('position as max').first()
    const category = await PortfolioCategory.create({
      ...payload,
      isActive: payload.isActive ?? true,
      companyId,
      slug: await uniqueSlug(companyId, payload.nameEn),
      position: Number(last?.$extras.max ?? -1) + 1,
    })
    ctx.response.status(201)
    return { data: categoryJson(category) }
  }

  async updateCategory(ctx: HttpContext) {
    const category = await findForTenant(PortfolioCategory, ctx, ctx.params.id)
    category.merge(await ctx.request.validateUsing(updateCategoryValidator))
    await category.save()
    return { data: categoryJson(category) }
  }

  /** Borra la categoría; obras y fotos quedan sin categoría (ON DELETE SET NULL) */
  async destroyCategory(ctx: HttpContext) {
    const category = await findForTenant(PortfolioCategory, ctx, ctx.params.id)
    await category.delete()
    return { message: t(requestLocale(ctx), 'DELETED') }
  }

  /** POST /portfolio/categories/reorder { ids: [3, 1, 2] } */
  async reorder(ctx: HttpContext) {
    const { ids } = await ctx.request.validateUsing(reorderCategoriesValidator, {
      meta: { companyId: ctx.tenant.companyId },
    })
    await db.transaction(async (trx) => {
      for (const [position, id] of ids.entries()) {
        await trx
          .from('portfolio_categories')
          .where('company_id', ctx.tenant.companyId)
          .where('id', id)
          .update({ position })
      }
    })
    return this.categories(ctx)
  }

  /** GET /portfolio/photos?jobId=&categoryId=&uncategorized=1 → todas las fotos de la empresa */
  async photos(ctx: HttpContext) {
    const { jobId, categoryId, uncategorized } = ctx.request.qs()
    const query = forTenant(JobPhoto.query(), ctx).orderBy('job_id').orderBy('position').orderBy('id')
    if (jobId) query.where('job_id', jobId)
    if (categoryId) query.where('category_id', categoryId)
    if (uncategorized) {
      // Sin categoría propia ni de su obra (o sin obra)
      query
        .whereNull('category_id')
        .where((q) =>
          q.whereNull('job_id').orWhereIn('job_id', (sub) => sub.from('jobs').select('id').whereNull('category_id'))
        )
    }
    return { data: (await query.limit(2000)).map(photoJson) }
  }

  /** POST /portfolio/photos/bulk { photoIds, jobId?, categoryId?, isPublic? } */
  async bulk(ctx: HttpContext) {
    const { photoIds, jobId, categoryId, isPublic } = await ctx.request.validateUsing(bulkPhotosValidator, {
      meta: { companyId: ctx.tenant.companyId },
    })
    const changes: Record<string, unknown> = { updated_at: new Date() }
    if (jobId !== undefined) changes.job_id = jobId
    if (categoryId !== undefined) changes.category_id = categoryId
    if (isPublic !== undefined) changes.is_public = isPublic
    const updated = await db
      .from('job_photos')
      .where('company_id', ctx.tenant.companyId)
      .whereIn('id', photoIds)
      .update(changes)
    return { data: { updated: Array.isArray(updated) ? updated.length : Number(updated) } }
  }

  /**
   * POST /portfolio/photos (multipart: photo, categoryId, caption?, captionEs?, isPublic?)
   * Sube una foto al portafolio eligiendo solo la categoría, sin obra. Por defecto queda
   * visible en la página pública, al final de su categoría.
   */
  async storePhoto(ctx: HttpContext) {
    const companyId = ctx.tenant.companyId
    const { photo, categoryId, caption, captionEs, isPublic } = await ctx.request.validateUsing(
      portfolioPhotoValidator,
      { meta: { companyId } }
    )
    const { key, hasVariants } = await savePhotoFile(companyId, 'portfolio', photo)
    try {
      const last = await JobPhoto.query()
        .where('company_id', companyId)
        .whereNull('job_id')
        .max('position as max')
        .first()
      const created = await JobPhoto.create({
        companyId,
        jobId: null,
        categoryId,
        path: key,
        hasVariants,
        caption: caption ?? null,
        captionEs: captionEs ?? null,
        isPublic: isPublic ?? true,
        position: Number(last?.$extras.max ?? 0) + 1,
      })
      ctx.response.status(201)
      return { data: photoJson(created) }
    } catch (error) {
      await deletePhotoFiles(key)
      throw error
    }
  }

  /** PATCH /portfolio/photos/:id { caption?, captionEs?, categoryId?, isPublic? } */
  async updatePhoto(ctx: HttpContext) {
    const photo = await findForTenant(JobPhoto, ctx, ctx.params.id)
    photo.merge(
      await ctx.request.validateUsing(updatePortfolioPhotoValidator, {
        meta: { companyId: ctx.tenant.companyId },
      })
    )
    await photo.save()
    return { data: photoJson(photo) }
  }
}
