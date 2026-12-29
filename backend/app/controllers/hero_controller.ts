import { randomUUID } from 'node:crypto'
import type { HttpContext } from '@adonisjs/core/http'
import drive from '@adonisjs/drive/services/main'
import { errors as vineErrors } from '@vinejs/vine'
import Company from '#models/company'
import JobPhoto from '#models/job_photo'
import {
  HERO_CONTENT_TYPES,
  HERO_SLOTS,
  heroAdminJson,
  isHeroSlot,
  parseEmbedUrl,
  sniffFile,
} from '#services/hero'
import type { HeroSlot } from '#services/hero'
import { heroImageValidator, heroSettingsValidator, heroVideoValidator } from '#validators/hero'
import { processUploadedImage } from '#services/image_processing'

const invalid = (field: string, rule: string) =>
  new vineErrors.E_VALIDATION_ERROR([{ field, rule, message: rule }])

/**
 * Empresa sobre la que se trabaja: la del company_admin (tenant) o, en las
 * rutas /admin/companies/:id/hero, la que indique el superadmin.
 */
async function targetCompany(ctx: HttpContext): Promise<Company> {
  if (ctx.params.id !== undefined) return Company.findOrFail(ctx.params.id)
  return ctx.tenant.company
}

async function deleteFile(path: string | null) {
  if (path) await drive.use().delete(path).catch(() => {})
}

/** Comprueba que lo elegido tenga su archivo o enlace */
function checkConsistency(c: Company) {
  if (c.heroBgType === 'image' && !c.heroBgImagePath && !c.heroBgPhotoId) throw invalid('bgType', 'heroMissingFile')
  if (c.heroBgType === 'video' && !c.heroBgVideoPath) throw invalid('bgType', 'heroMissingFile')
  if (c.heroMediaType === 'image' && !c.heroMediaImagePath && !c.heroMediaPhotoId) throw invalid('mediaType', 'heroMissingFile')
  if (c.heroMediaType === 'video' && !c.heroMediaVideoPath) throw invalid('mediaType', 'heroMissingFile')
  if (c.heroMediaType === 'embed' && !c.heroMediaEmbedUrl) throw invalid('embedUrl', 'embedUrl')
}

/**
 * Cabecera (hero) de la página pública: fondo, media destacada y logo.
 * Lo edita el company_admin (/company/hero) o el superadmin (/admin/companies/:id/hero).
 */
export default class HeroController {
  async show(ctx: HttpContext) {
    return { data: await heroAdminJson(await targetCompany(ctx)) }
  }

  /** GET /hero/photos: fotos públicas del portafolio que se pueden usar en el hero */
  async photos(ctx: HttpContext) {
    const company = await targetCompany(ctx)
    const photos = await JobPhoto.query()
      .where('company_id', company.id)
      .where('is_public', true)
      .orderBy('job_id')
      .orderBy('position')
      .orderBy('id')
    return { data: photos.map((p) => ({ id: p.id, url: p.publicUrl, caption: p.caption })) }
  }

  /** PATCH: tipos, overlay, fotos del portafolio, enlace de video y fondo del logo */
  async update(ctx: HttpContext) {
    const company = await targetCompany(ctx)
    const data = await ctx.request.validateUsing(heroSettingsValidator, { meta: { companyId: company.id } })

    if (data.embedUrl !== undefined) {
      if (data.embedUrl) {
        const embed = parseEmbedUrl(data.embedUrl)
        if (!embed) throw invalid('embedUrl', 'embedUrl')
        company.heroMediaEmbedUrl = embed.canonicalUrl
      } else {
        company.heroMediaEmbedUrl = null
      }
    }
    // Elegir una foto del portafolio reemplaza a la imagen subida (y viceversa)
    if (data.bgPhotoId !== undefined) {
      if (data.bgPhotoId) {
        await deleteFile(company.heroBgImagePath)
        company.heroBgImagePath = null
      }
      company.heroBgPhotoId = data.bgPhotoId
    }
    if (data.mediaPhotoId !== undefined) {
      if (data.mediaPhotoId) {
        await deleteFile(company.heroMediaImagePath)
        company.heroMediaImagePath = null
      }
      company.heroMediaPhotoId = data.mediaPhotoId
    }
    if (data.bgType !== undefined) company.heroBgType = data.bgType
    if (data.mediaType !== undefined) company.heroMediaType = data.mediaType
    if (data.overlay !== undefined) company.heroOverlay = data.overlay
    if (data.logoBackground !== undefined) company.logoBackground = data.logoBackground
    if (data.chatGreetingEs !== undefined) company.chatGreetingEs = data.chatGreetingEs || null
    if (data.chatGreetingEn !== undefined) company.chatGreetingEn = data.chatGreetingEn || null
    if (data.serviceArea !== undefined) company.serviceArea = data.serviceArea || null
    if (data.aboutEs !== undefined) company.aboutEs = data.aboutEs || null
    if (data.aboutEn !== undefined) company.aboutEn = data.aboutEn || null

    checkConsistency(company)
    await company.save()
    return { data: await heroAdminJson(company) }
  }

  /** POST /hero/:slot (multipart, campo "file"): bg-image, bg-video, media-image, media-video */
  async upload(ctx: HttpContext) {
    const slot = String(ctx.params.slot)
    if (!isHeroSlot(slot)) return ctx.response.notFound({ errors: [{ code: 'E_ROW_NOT_FOUND', message: 'Not found' }] })
    const company = await targetCompany(ctx)
    const def = HERO_SLOTS[slot]
    const { file } = await ctx.request.validateUsing(def.kind === 'image' ? heroImageValidator : heroVideoValidator)

    let key: string
    if (def.kind === 'image') {
      // Imagen: se gira, se reduce a 2000 px, se quitan los metadatos (GPS) y HEIC pasa a JPEG
      const processed = await processUploadedImage(file.tmpPath!, file.extname ?? '', 'file')
      key = `companies/${company.id}/hero/${slot}-${randomUUID()}.${processed.ext}`
      await drive.use().put(key, processed.buffer, { contentType: processed.contentType })
    } else {
      // Vídeo: tipo real por la firma del archivo
      const real = await sniffFile(file.tmpPath!)
      if (!real || !['mp4', 'webm'].includes(real)) throw invalid('file', 'fileContent')
      key = `companies/${company.id}/hero/${slot}-${randomUUID()}.${real}`
      await file.moveToDisk(key)
    }
    const previous = company[def.column]
    company[def.column] = key
    if (slot === 'bg-image') company.heroBgPhotoId = null
    if (slot === 'media-image') company.heroMediaPhotoId = null
    await company.save()
    await deleteFile(previous)
    return { data: await heroAdminJson(company) }
  }

  /** DELETE /hero/:slot: borra el archivo; si era el que se mostraba, vuelve a "ninguno" */
  async destroy(ctx: HttpContext) {
    const slot = String(ctx.params.slot)
    if (!isHeroSlot(slot)) return ctx.response.notFound({ errors: [{ code: 'E_ROW_NOT_FOUND', message: 'Not found' }] })
    const company = await targetCompany(ctx)
    const column = HERO_SLOTS[slot].column
    await deleteFile(company[column])
    company[column] = null
    if (slot === 'bg-video' && company.heroBgType === 'video') company.heroBgType = 'none'
    if (slot === 'bg-image' && company.heroBgType === 'image' && !company.heroBgPhotoId) company.heroBgType = 'none'
    if (slot === 'media-video' && company.heroMediaType === 'video') company.heroMediaType = 'none'
    if (slot === 'media-image' && company.heroMediaType === 'image' && !company.heroMediaPhotoId) company.heroMediaType = 'none'
    await company.save()
    return { data: await heroAdminJson(company) }
  }

  /**
   * GET /public/companies/:slug/hero/:slot — archivo público del hero.
   * Admite peticiones parciales (Range) para que el video se pueda adelantar.
   */
  async file({ params, request, response }: HttpContext) {
    const slot = String(params.slot)
    if (!isHeroSlot(slot)) return response.notFound({ errors: [{ code: 'E_ROW_NOT_FOUND', message: 'Not found' }] })
    const company = await Company.query().where('slug', String(params.slug)).where('is_active', true).firstOrFail()
    const path = company[HERO_SLOTS[slot as HeroSlot].column]
    if (!path) return response.notFound({ errors: [{ code: 'E_ROW_NOT_FOUND', message: 'Not found' }] })

    const ext = path.split('.').pop()!.toLowerCase()
    const bytes = Buffer.from(await drive.use().getBytes(path))
    response.header('Content-Type', HERO_CONTENT_TYPES[ext] ?? 'application/octet-stream')
    response.header('X-Content-Type-Options', 'nosniff')
    response.header('Content-Security-Policy', "default-src 'none'; sandbox")
    response.header('Cross-Origin-Resource-Policy', 'cross-origin')
    response.header('Cache-Control', 'public, max-age=31536000, immutable')
    response.header('Accept-Ranges', 'bytes')

    const range = request.header('range')
    const match = range?.match(/^bytes=(\d*)-(\d*)$/)
    if (match && (match[1] || match[2])) {
      const size = bytes.length
      let start = match[1] ? Number(match[1]) : size - Number(match[2])
      let end = match[1] && match[2] ? Number(match[2]) : size - 1
      start = Math.max(0, start)
      end = Math.min(end, size - 1)
      if (start > end) {
        response.header('Content-Range', `bytes */${size}`)
        return response.status(416).send('')
      }
      response.header('Content-Range', `bytes ${start}-${end}/${size}`)
      response.status(206)
      return response.send(bytes.subarray(start, end + 1))
    }
    return response.send(bytes)
  }
}
