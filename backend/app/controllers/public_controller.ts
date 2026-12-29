import { createHash } from 'node:crypto'
import type { HttpContext } from '@adonisjs/core/http'
import drive from '@adonisjs/drive/services/main'
import env from '#start/env'
import Company from '#models/company'
import Job from '#models/job'
import JobPhoto from '#models/job_photo'
import { isVariantName, variantKey } from '#services/image_variants'
import ContactRequest from '#models/contact_request'
import PortfolioCategory from '#models/portfolio_category'
import Rating from '#models/rating'
import db from '@adonisjs/lucid/services/db'
import AppError from '#exceptions/app_error'
import { notifyContact } from '#services/contact_notifier'
import { publicContactValidator } from '#validators/public'
import { publicRatingValidator } from '#validators/portfolio'
import { heroPublicJson } from '#services/hero'
import { companySeo } from '#services/seo'
import { contactLimiter, ratingLimiter } from '#start/limiter'
import { requestLocale, t } from '#i18n/index'

/**
 * Página pública de cada empresa (sin login). Solo expone datos de
 * presentación: nunca clientes, importes, direcciones de obras ni datos internos.
 */
async function activeCompany(slug: string) {
  return Company.query().where('slug', String(slug)).where('is_active', true).firstOrFail()
}

export function publicCompanyJson(c: Company) {
  return {
    name: c.name,
    slug: c.slug,
    logoUrl: c.logoUrl,
    primaryColor: c.primaryColor,
    secondaryColor: c.secondaryColor,
    industry: c.industry,
    licenseInfo: c.licenseInfo,
    insuranceInfo: c.insuranceInfo,
    phone: c.phone,
    email: c.email,
    whatsappNumber: c.whatsappNumber,
    address: c.address,
    serviceArea: c.serviceArea,
    defaultLocale: c.defaultLocale,
    /** Saludo del panel de mensajes (null = texto por defecto del idioma) */
    chatGreeting: { es: c.chatGreetingEs, en: c.chatGreetingEn },
  }
}

/** Hash con la APP_KEY: no se guarda la IP ni el navegador en claro */
function hashValue(value: string) {
  return createHash('sha256')
    .update(`${env.get('APP_KEY').release()}:${value}`)
    .digest('hex')
}

/** Promedio y número de calificaciones APROBADAS por obra */
async function ratingSummaries(companyId: number, jobIds: number[]) {
  const map = new Map<number, { average: number; count: number }>()
  if (jobIds.length === 0) return map
  const rows = await db
    .from('ratings')
    .where('company_id', companyId)
    .where('status', 'approved')
    .whereIn('job_id', jobIds)
    .groupBy('job_id')
    .select('job_id')
    .avg('stars as average')
    .count('* as count')
  for (const r of rows) {
    map.set(Number(r.job_id), {
      average: Math.round(Number(r.average) * 10) / 10,
      count: Number(r.count),
    })
  }
  return map
}

export default class PublicController {
  /** GET /public/companies/:slug */
  async company({ params }: HttpContext) {
    const company = await activeCompany(params.slug)
    const [hero, seo] = await Promise.all([heroPublicJson(company), companySeo(company)])
    return { data: { ...publicCompanyJson(company), hero, seo } }
  }

  /**
   * GET /public/companies/:slug/photos → fotos públicas agrupadas por obra,
   * con la categoría efectiva de cada foto, las categorías activas y las
   * calificaciones aprobadas de cada obra. Las fotos subidas por categoría (sin obra)
   * van al final en un grupo con id null, sin nombre ni calificación.
   */
  async photos({ params }: HttpContext) {
    const company = await activeCompany(params.slug)
    const [jobs, categories, loose] = await Promise.all([
      Job.query()
        .where('company_id', company.id)
        .whereHas('photos', (q) => q.where('is_public', true))
        .preload('photos', (q) => q.where('is_public', true).orderBy('position').orderBy('id'))
        .orderBy('updated_at', 'desc'),
      PortfolioCategory.query()
        .where('company_id', company.id)
        .where('is_active', true)
        .orderBy('position')
        .orderBy('id'),
      JobPhoto.query()
        .where('company_id', company.id)
        .whereNull('job_id')
        .where('is_public', true)
        .orderBy('position')
        .orderBy('id'),
    ])
    const active = new Set(categories.map((c) => c.id))
    // Obra sin categoría: se usa la que coincide con su tipo de trabajo
    // (interior → "interior", exterior → "exterior") para no caer en "Otros trabajos"
    const bySlug = new Map(categories.map((c) => [c.slug, c.id]))
    const jobCategory = (job: Job) => job.categoryId ?? bySlug.get(job.workType) ?? null
    const visible = (id: number | null) => (id && active.has(id) ? id : null)
    const ratings = await ratingSummaries(
      company.id,
      jobs.map((j) => j.id)
    )
    const photoJson = (p: JobPhoto, categoryId: number | null) => ({
      id: p.id,
      url: p.publicUrl,
      // Versiones reducidas (WebP): miniatura para la galería y grande para el hero
      thumbUrl: p.publicVariantUrl('sm'),
      largeUrl: p.publicVariantUrl('lg'),
      caption: p.caption,
      captionEs: p.captionEs,
      categoryId: visible(categoryId),
    })
    const gallery = jobs.map((job) => ({
      id: job.id,
      name: job.name,
      workType: job.workType,
      categoryId: visible(jobCategory(job)),
      rating: ratings.get(job.id) ?? { average: 0, count: 0 },
      // La portada de la obra va primero
      photos: [...job.photos]
        .sort((a, b) => Number(b.id === job.coverPhotoId) - Number(a.id === job.coverPhotoId))
        .map((p) => photoJson(p, p.categoryId ?? jobCategory(job))),
    }))
    return {
      data: [
        ...gallery,
        ...(loose.length
          ? [
              {
                id: null,
                name: null,
                workType: null,
                categoryId: null,
                rating: null,
                photos: loose.map((p) => photoJson(p, p.categoryId)),
              },
            ]
          : []),
      ],
      categories: categories.map((c) => ({
        id: c.id,
        slug: c.slug,
        nameEs: c.nameEs,
        nameEn: c.nameEn,
      })),
    }
  }

  /**
   * POST /public/companies/:slug/jobs/:jobId/ratings
   * Una calificación por obra y visitante; queda pendiente de moderación salvo
   * que la empresa tenga activada la aprobación automática.
   */
  async rate(ctx: HttpContext) {
    const { request, response, params } = ctx
    const company = await activeCompany(params.slug)
    // Solo se pueden calificar obras visibles en la página pública
    const job = await Job.query()
      .where('company_id', company.id)
      .where('id', params.jobId)
      .whereHas('photos', (q) => q.where('is_public', true))
      .firstOrFail()
    const { website, ...data } = await request.validateUsing(publicRatingValidator)
    const locale = requestLocale(ctx)

    await ratingLimiter().consume(`rating:${request.ip()}`)

    const status = company.autoApproveRatings ? 'approved' : 'pending'
    const message = t(locale, status === 'approved' ? 'RATING_PUBLISHED' : 'RATING_RECEIVED')
    if (website && website.trim() !== '') {
      return response.status(201).send({ message, status })
    }

    const ipHash = hashValue(request.ip())
    if (await Rating.query().where('job_id', job.id).where('ip_hash', ipHash).first()) {
      throw new AppError('E_ALREADY_RATED', 409)
    }
    try {
      await Rating.create({
        companyId: company.id,
        jobId: job.id,
        stars: data.stars,
        comment: data.comment || null,
        authorName: data.authorName || null,
        ipHash,
        userAgentHash: request.header('user-agent')
          ? hashValue(request.header('user-agent')!)
          : null,
        status,
      })
    } catch (error: any) {
      // Carrera entre dos envíos simultáneos: lo frena el índice único
      if (error?.code === '23505') throw new AppError('E_ALREADY_RATED', 409)
      throw error
    }
    return response.status(201).send({ message, status })
  }

  /** GET /public/photos//:id → archivo, solo si la foto es pública y la empresa está activa */
  async photoFile({ params, request, response }: HttpContext) {
    const photo = await JobPhoto.query()
      .where('id', params.id)
      .where('is_public', true)
      .whereIn('company_id', (q) => q.from('companies').select('id').where('is_active', true))
      .firstOrFail()
    // ?size=sm|lg → versión reducida; si no existe, el original
    const size = request.input('size')
    let bytes: Uint8Array | null = null
    let contentType = photo.contentType
    if (isVariantName(size) && photo.hasVariants) {
      bytes = await drive
        .use()
        .getBytes(variantKey(photo.path, size))
        .catch(() => null)
      if (bytes) contentType = 'image/webp'
    }
    bytes ??= await drive.use().getBytes(photo.path)
    response.header('Content-Type', contentType)
    response.header('Cache-Control', 'public, max-age=3600')
    response.header('X-Content-Type-Options', 'nosniff')
    response.header('Content-Security-Policy', "default-src 'none'; sandbox")
    response.header('Cross-Origin-Resource-Policy', 'cross-origin')
    return response.send(Buffer.from(bytes))
  }

  /** POST /public/companies/:slug/contact (con límite por IP y honeypot) */
  async contact(ctx: HttpContext) {
    const { request, response, params } = ctx
    const company = await activeCompany(params.slug)
    const { website, ...data } = await request.validateUsing(publicContactValidator)
    const locale = data.locale ?? requestLocale(ctx)
    const message = t(locale, 'CONTACT_RECEIVED')

    // Límite por IP y empresa (también cuenta los envíos de bots)
    await contactLimiter().consume(`contact:${company.id}:${request.ip()}`)

    // Honeypot: respondemos igual que si fuera válido, pero no guardamos nada
    if (website && website.trim() !== '') {
      return response.status(201).send({ message })
    }

    const contact = await ContactRequest.create({
      companyId: company.id,
      name: data.name,
      email: data.email,
      phone: data.phone ?? null,
      message: data.message,
      interest: data.interest ?? null,
      subject: data.subject ?? null,
      source: data.source ?? 'quote_form',
      locale,
      ipHash: hashValue(request.ip()),
      status: 'new',
    })

    // Aviso por correo a la empresa (si falla, el contacto ya está guardado y queda notify_error)
    await notifyContact(company, contact)

    return response.status(201).send({ message })
  }
}
