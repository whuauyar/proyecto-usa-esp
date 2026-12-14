import { createHash } from 'node:crypto'
import type { HttpContext } from '@adonisjs/core/http'
import drive from '@adonisjs/drive/services/main'
import mail from '@adonisjs/mail/services/main'
import logger from '@adonisjs/core/services/logger'
import env from '#start/env'
import Company from '#models/company'
import Job from '#models/job'
import JobPhoto from '#models/job_photo'
import ContactRequest from '#models/contact_request'
import NewContactNotification from '#mails/new_contact_notification'
import { publicContactValidator } from '#validators/public'
import { contactLimiter } from '#start/limiter'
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
    defaultLocale: c.defaultLocale,
  }
}

export default class PublicController {
  /** GET /public/companies/:slug */
  async company({ params }: HttpContext) {
    return { data: publicCompanyJson(await activeCompany(params.slug)) }
  }

  /** GET /public/companies/:slug/photos → fotos públicas agrupadas por obra */
  async photos({ params }: HttpContext) {
    const company = await activeCompany(params.slug)
    const jobs = await Job.query()
      .where('company_id', company.id)
      .whereHas('photos', (q) => q.where('is_public', true))
      .preload('photos', (q) => q.where('is_public', true))
      .orderBy('updated_at', 'desc')
    return {
      data: jobs.map((job) => ({
        id: job.id,
        name: job.name,
        workType: job.workType,
        photos: job.photos.map((p) => ({ id: p.id, url: p.publicUrl, caption: p.caption })),
      })),
    }
  }

  /** GET /public/photos/:id → archivo, solo si la foto es pública y la empresa está activa */
  async photoFile({ params, response }: HttpContext) {
    const photo = await JobPhoto.query()
      .where('id', params.id)
      .where('is_public', true)
      .whereIn('company_id', (q) => q.from('companies').select('id').where('is_active', true))
      .firstOrFail()
    const bytes = await drive.use().getBytes(photo.path)
    response.header('Content-Type', photo.contentType)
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
      locale,
      ipHash: createHash('sha256')
        .update(`${env.get('APP_KEY').release()}:${request.ip()}`)
        .digest('hex'),
      status: 'new',
    })

    const to = company.notificationEmail ?? company.email
    if (to) {
      // Se encola y se envía en segundo plano: un fallo del correo no afecta
      // al visitante (el contacto ya está guardado).
      try {
        await mail.sendLater(new NewContactNotification(company, contact, to))
      } catch (error) {
        logger.error({ err: error, contactId: contact.id }, 'No se pudo encolar el aviso de contacto')
      }
    }

    return response.status(201).send({ message })
  }
}
