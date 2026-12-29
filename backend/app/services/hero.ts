import { open } from 'node:fs/promises'
import env from '#start/env'
import type Company from '#models/company'
import JobPhoto from '#models/job_photo'

/** Archivos del hero: cada "slot" es una columna de companies */
export const HERO_SLOTS = {
  'bg-image': { column: 'heroBgImagePath', kind: 'image', maxSize: '5mb' },
  'bg-video': { column: 'heroBgVideoPath', kind: 'video', maxSize: '40mb' },
  'media-image': { column: 'heroMediaImagePath', kind: 'image', maxSize: '5mb' },
  'media-video': { column: 'heroMediaVideoPath', kind: 'video', maxSize: '40mb' },
} as const
export type HeroSlot = keyof typeof HERO_SLOTS
export const isHeroSlot = (s: string): s is HeroSlot => s in HERO_SLOTS

export const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp']
export const VIDEO_EXTENSIONS = ['mp4', 'webm']

export const HERO_CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  mp4: 'video/mp4',
  webm: 'video/webm',
}

/**
 * Tipo real del archivo por su firma (no por la extensión ni por lo que
 * declare el navegador). Devuelve null si no es un formato admitido.
 */
export function sniffMedia(bytes: Buffer): 'jpg' | 'png' | 'webp' | 'mp4' | 'webm' | null {
  if (bytes.length < 12) return null
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg'
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp'
  if (bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return 'webm'
  // MP4: caja "ftyp" en el byte 4; se excluye QuickTime (.mov)
  if (bytes.subarray(4, 8).toString('latin1') === 'ftyp') {
    const brand = bytes.subarray(8, 12).toString('latin1')
    return brand === 'qt  ' ? null : 'mp4'
  }
  return null
}

export async function sniffFile(path: string) {
  const handle = await open(path, 'r')
  try {
    const buffer = Buffer.alloc(32)
    await handle.read(buffer, 0, 32, 0)
    return sniffMedia(buffer)
  } finally {
    await handle.close()
  }
}

export interface EmbedInfo {
  provider: 'youtube' | 'vimeo'
  id: string
  canonicalUrl: string
  embedUrl: string
  thumbnailUrl: string | null
}

/**
 * Valida un enlace de YouTube o Vimeo y lo normaliza. Solo se aceptan los
 * dominios oficiales; el reproductor de YouTube se usa en modo sin cookies.
 */
export function parseEmbedUrl(raw: string): EmbedInfo | null {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  const host = url.hostname.toLowerCase().replace(/^www\.|^m\./, '')
  let id: string | null = null

  if (host === 'youtu.be') {
    id = url.pathname.slice(1).split('/')[0]
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v')
    else {
      const m = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)
      id = m?.[1] ?? null
    }
  }
  if (id !== null) {
    if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return null
    return {
      provider: 'youtube',
      id,
      canonicalUrl: `https://www.youtube.com/watch?v=${id}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`,
      thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    }
  }

  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const m = url.pathname.match(/^\/(?:video\/)?(\d{6,12})(?:\/|$)/)
    if (!m) return null
    return {
      provider: 'vimeo',
      id: m[1],
      canonicalUrl: `https://vimeo.com/${m[1]}`,
      embedUrl: `https://player.vimeo.com/video/${m[1]}?autoplay=1&dnt=1`,
      thumbnailUrl: null,
    }
  }
  return null
}

function fileUrl(company: Company, slot: HeroSlot, path: string | null) {
  if (!path) return null
  const version = path.split('/').pop()!.replace(/\.\w+$/, '')
  return `${env.get('APP_URL')}/public/companies/${company.slug}/hero/${slot}?v=${version}`
}

/** Foto del portafolio elegida: solo vale si es pública y de la misma empresa */
async function portfolioPhoto(company: Company, id: number | null) {
  if (!id) return null
  return JobPhoto.query().where('id', id).where('company_id', company.id).where('is_public', true).first()
}

/** Datos del hero para la página pública: solo URLs públicas, ni rutas internas ni ids */
export async function heroPublicJson(company: Company) {
  const [bgPhoto, mediaPhoto] = await Promise.all([
    portfolioPhoto(company, company.heroBgPhotoId),
    portfolioPhoto(company, company.heroMediaPhotoId),
  ])
  // Foto del portafolio como fondo: su versión grande reducida (la misma URL que usa el carrusel)
  const bgImage = bgPhoto?.publicVariantUrl('lg') ?? fileUrl(company, 'bg-image', company.heroBgImagePath)
  const bgVideo = fileUrl(company, 'bg-video', company.heroBgVideoPath)

  let background: { type: 'none' } | { type: 'image'; imageUrl: string } | { type: 'video'; videoUrl: string; posterUrl: string | null }
  if (company.heroBgType === 'image' && bgImage) background = { type: 'image', imageUrl: bgImage }
  else if (company.heroBgType === 'video' && bgVideo) background = { type: 'video', videoUrl: bgVideo, posterUrl: bgImage }
  else background = { type: 'none' }

  const mediaImage = mediaPhoto?.publicUrl ?? fileUrl(company, 'media-image', company.heroMediaImagePath)
  const mediaVideo = fileUrl(company, 'media-video', company.heroMediaVideoPath)
  const embed = company.heroMediaEmbedUrl ? parseEmbedUrl(company.heroMediaEmbedUrl) : null

  let media: Record<string, unknown> = { type: 'none' }
  if (company.heroMediaType === 'image' && mediaImage) media = { type: 'image', imageUrl: mediaImage }
  else if (company.heroMediaType === 'video' && mediaVideo) media = { type: 'video', videoUrl: mediaVideo, posterUrl: mediaImage }
  else if (company.heroMediaType === 'embed' && embed) {
    media = { type: 'embed', provider: embed.provider, embedUrl: embed.embedUrl, thumbnailUrl: embed.thumbnailUrl }
  }

  return {
    background,
    overlay: company.heroOverlay,
    media,
    logoBackground: company.logoBackground,
  }
}

/** Configuración completa para el panel (incluye qué está subido y la vista previa) */
export async function heroAdminJson(company: Company) {
  return {
    bgType: company.heroBgType,
    bgPhotoId: company.heroBgPhotoId,
    overlay: company.heroOverlay,
    mediaType: company.heroMediaType,
    mediaPhotoId: company.heroMediaPhotoId,
    embedUrl: company.heroMediaEmbedUrl,
    logoBackground: company.logoBackground,
    chatGreetingEs: company.chatGreetingEs,
    chatGreetingEn: company.chatGreetingEn,
    serviceArea: company.serviceArea,
    aboutEs: company.aboutEs,
    aboutEn: company.aboutEn,
    files: {
      'bg-image': fileUrl(company, 'bg-image', company.heroBgImagePath),
      'bg-video': fileUrl(company, 'bg-video', company.heroBgVideoPath),
      'media-image': fileUrl(company, 'media-image', company.heroMediaImagePath),
      'media-video': fileUrl(company, 'media-video', company.heroMediaVideoPath),
    },
    preview: await heroPublicJson(company),
  }
}
