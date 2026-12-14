import type { HttpContext } from '@adonisjs/core/http'
import Rating from '#models/rating'
import { findForTenant, forTenant } from '#helpers/tenant'
import { hideRatingValidator } from '#validators/portfolio'
import { requestLocale, t } from '#i18n/index'

export function ratingJson(r: Rating) {
  return {
    id: r.id,
    jobId: r.jobId,
    job: r.$preloaded.job ? { id: r.job.id, name: r.job.name } : undefined,
    stars: r.stars,
    comment: r.comment,
    authorName: r.authorName,
    status: r.status,
    moderationReason: r.moderationReason,
    createdAt: r.createdAt,
  }
}

/**
 * Moderación de calificaciones (company_admin). Solo aprobar, ocultar o
 * eliminar: no existe ninguna ruta para cambiar estrellas ni comentarios.
 */
export default class RatingsController {
  async index(ctx: HttpContext) {
    const query = forTenant(Rating.query(), ctx).preload('job').orderBy('created_at', 'desc').limit(1000)
    const status = ctx.request.input('status')
    if (status) query.where('status', status)
    return { data: (await query).map(ratingJson) }
  }

  async approve(ctx: HttpContext) {
    const rating = await findForTenant(Rating, ctx, ctx.params.id)
    rating.status = 'approved'
    rating.moderationReason = null
    await rating.save()
    await rating.load('job')
    return { data: ratingJson(rating) }
  }

  async hide(ctx: HttpContext) {
    const rating = await findForTenant(Rating, ctx, ctx.params.id)
    const { reason } = await ctx.request.validateUsing(hideRatingValidator)
    rating.status = 'hidden'
    rating.moderationReason = reason
    await rating.save()
    await rating.load('job')
    return { data: ratingJson(rating) }
  }

  async destroy(ctx: HttpContext) {
    const rating = await findForTenant(Rating, ctx, ctx.params.id)
    await rating.delete()
    return { message: t(requestLocale(ctx), 'DELETED') }
  }
}
