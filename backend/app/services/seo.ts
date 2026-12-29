import { createHash } from 'node:crypto'
import { DateTime } from 'luxon'
import env from '#start/env'
import Company from '#models/company'
import JobPhoto from '#models/job_photo'
import PortfolioCategory from '#models/portfolio_category'

/**
 * Buscadores (Google, Bing…). El frontend es una SPA: sin esto, un buscador que no ejecuta
 * JavaScript recibe un HTML vacío. Aquí se generan robots.txt, sitemap.xml y el <head> y el
 * texto de /c/:slug que frontend_middleware entrega ya dentro del HTML.
 */

export type SeoLocale = 'es' | 'en'
export interface SeoTexts {
  title: string
  description: string
  about: string | null
}

/** Origen público de la web (sin barra final) */
export function siteUrl() {
  return (env.get('FRONTEND_URL') || env.get('APP_URL').replace(/\/api\/?$/, '')).replace(
    /\/+$/,
    ''
  )
}

export const companyPageUrl = (slug: string) => `${siteUrl()}/c/${encodeURIComponent(slug)}`

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}
const escape = (value: string) => value.replace(/[&<>"']/g, (c) => ESCAPES[c])

/** Los buscadores cortan la descripción hacia los 160 caracteres: se corta antes, por palabra */
function shorten(text: string, max = 160) {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max - 1)
  return `${cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : cut.length)}…`
}

function textsFor(company: Company, categories: PortfolioCategory[], locale: SeoLocale): SeoTexts {
  const es = locale === 'es'
  const names = categories.map((c) => (es ? c.nameEs : c.nameEn)).join(', ')
  const work = company.industry ?? (es ? 'Nuestros trabajos' : 'Our work')
  const area = company.serviceArea ? ` ${es ? 'en' : 'in'} ${company.serviceArea}` : ''
  const about = (es ? company.aboutEs : company.aboutEn) || null
  const fallback = es
    ? `${company.name}: ${work}${area}${names ? ` (${names})` : ''}. Mira nuestros trabajos y pide tu cotización por WhatsApp o correo.`
    : `${company.name}: ${work}${area}${names ? ` (${names})` : ''}. See our work and request a quote by WhatsApp or email.`
  return {
    title: company.industry || area ? `${company.name} | ${work}${area}` : company.name,
    description: shorten(about ?? fallback),
    about,
  }
}

const activeCategories = (companyId: number) =>
  PortfolioCategory.query()
    .where('company_id', companyId)
    .where('is_active', true)
    .orderBy('position')
    .orderBy('id')

/** Textos de la página en los dos idiomas (los usa también el frontend: una sola fuente) */
export async function companySeo(company: Company): Promise<Record<SeoLocale, SeoTexts>> {
  const categories = await activeCategories(company.id)
  return { es: textsFor(company, categories, 'es'), en: textsFor(company, categories, 'en') }
}

/** Ficha schema.org: solo datos que ya se ven en la página. Sin estrellas: Google no admite las propias. */
function structuredData(company: Company, description: string, images: string[]) {
  const zip = company.address?.match(/\b\d{5}(?:-\d{4})?\s*$/)?.[0].trim()
  return {
    '@context': 'https://schema.org',
    '@type': /paint|pint/i.test(company.industry ?? '') ? 'HousePainter' : 'LocalBusiness',
    '@id': `${companyPageUrl(company.slug)}#business`,
    'name': company.name,
    'url': companyPageUrl(company.slug),
    description,
    ...(company.logoUrl ? { logo: company.logoUrl } : {}),
    ...(images.length ? { image: images } : {}),
    ...(company.phone ? { telephone: company.phone } : {}),
    ...(company.email ? { email: company.email } : {}),
    ...(company.address
      ? {
          address: {
            '@type': 'PostalAddress',
            'streetAddress': company.address,
            ...(zip ? { postalCode: zip } : {}),
            'addressCountry': 'US',
          },
        }
      : {}),
    ...(company.serviceArea ? { areaServed: company.serviceArea } : {}),
  }
}

/** Códigos de Google Search Console y Bing Webmaster Tools (variables de entorno, opcionales) */
function verificationTags() {
  const tag = (name: string, value?: string) =>
    value ? `<meta name="${name}" content="${escape(value.trim())}" />` : ''
  return (
    tag('google-site-verification', env.get('GOOGLE_SITE_VERIFICATION')) +
    tag('msvalidate.01', env.get('BING_SITE_VERIFICATION'))
  )
}

/** HTML de cualquier ruta que no es de una empresa: solo añade la verificación del sitio */
export function plainPage(indexHtml: string) {
  return indexHtml.replace('</head>', () => `${verificationTags()}</head>`)
}

/**
 * index.html con los datos de la empresa ya escritos, o null si no existe o está inactiva.
 * Lo marcado con data-seo lo quita React al cargar, porque la página pone sus propias etiquetas.
 */
export async function companyPage(indexHtml: string, slug: string): Promise<string | null> {
  const company = await Company.query().where('slug', slug).where('is_active', true).first()
  if (!company) return null

  const locale: SeoLocale = company.defaultLocale === 'es' ? 'es' : 'en'
  const [seo, photos] = await Promise.all([
    companySeo(company),
    JobPhoto.query()
      .where('company_id', company.id)
      .where('is_public', true)
      .orderBy('position')
      .orderBy('id')
      .limit(3),
  ])
  const { title, description, about } = seo[locale]
  const url = companyPageUrl(company.slug)
  const images = photos.map((p) => p.publicVariantUrl('lg'))
  const image = images[0] ?? company.logoUrl
  const property = (name: string, value: string) =>
    `<meta data-seo property="${name}" content="${escape(value)}" />`

  const head = [
    `<title data-seo>${escape(title)}</title>`,
    `<meta data-seo name="description" content="${escape(description)}" />`,
    `<link data-seo rel="canonical" href="${escape(url)}" />`,
    property('og:type', 'website'),
    property('og:title', title),
    property('og:description', description),
    property('og:url', url),
    property('og:locale', locale === 'es' ? 'es_US' : 'en_US'),
    ...(image ? [property('og:image', image)] : []),
    `<meta data-seo name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}" />`,
    // "<" escapado: ningún texto de la empresa puede cerrar la etiqueta script
    `<script type="application/ld+json">${JSON.stringify(
      structuredData(company, description, images)
    ).replace(/</g, '\\u003c')}</script>`,
  ].join('')

  const paragraph = (text: string | null) => (text ? `<p>${escape(text)}</p>` : '')
  const body =
    `<main class="mx-auto max-w-6xl px-4 py-10"><h1 class="text-3xl font-bold sm:text-4xl">${escape(company.name)}</h1>` +
    paragraph([company.industry, company.serviceArea].filter(Boolean).join(' · ')) +
    paragraph(about ?? description) +
    paragraph(company.licenseInfo) +
    paragraph(company.insuranceInfo) +
    paragraph(company.address) +
    (company.phone
      ? `<p><a href="tel:${escape(company.phone.replace(/[^\d+]/g, ''))}">${escape(company.phone)}</a></p>`
      : '') +
    (company.email
      ? `<p><a href="mailto:${escape(company.email)}">${escape(company.email)}</a></p>`
      : '') +
    '</main>'

  // Reemplazos con función: un "$&" en un texto no se interpreta
  return plainPage(indexHtml)
    .replace(/<html lang="\w+"/, () => `<html lang="${locale}"`)
    .replace(/<title>[^<]*<\/title>/, () => head)
    .replace('<div id="root"></div>', () => `<div id="root">${body}</div>`)
}

/** Se permite todo: lo privado pide login y las pantallas del panel llevan X-Robots-Tag: noindex */
export function robotsTxt() {
  return `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl()}/sitemap.xml\n`
}

const activeCompanies = () => Company.query().where('is_active', true).orderBy('id')

/** Una entrada por empresa activa, con sus fotos públicas para la búsqueda de imágenes */
export async function sitemapXml() {
  const companies = await activeCompanies()
  const photos = await JobPhoto.query()
    .whereIn(
      'company_id',
      companies.map((c) => c.id)
    )
    .where('is_public', true)
    .orderBy('position')
    .orderBy('id')

  const urls = companies.map((company) => {
    const own = photos.filter((p) => p.companyId === company.id)
    const changed = [company.updatedAt, ...own.map((p) => p.createdAt)].filter(
      (d): d is DateTime<true> => !!d?.isValid
    )
    const lastmod = DateTime.max(...changed)
      ?.toUTC()
      .toISODate()
    // El protocolo admite como máximo 1000 imágenes por página
    const images = own
      .slice(0, 1000)
      .map(
        (p) =>
          `<image:image><image:loc>${escape(p.publicVariantUrl('lg'))}</image:loc></image:image>`
      )
      .join('')
    return `<url><loc>${escape(companyPageUrl(company.slug))}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}${images}</url>`
  })
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">' +
    `${urls.join('')}</urlset>\n`
  )
}

/** Clave pública de IndexNow: se sirve en /<clave>.txt para demostrar que el sitio es nuestro */
export function indexNowKey() {
  return createHash('sha256')
    .update(`${env.get('APP_KEY').release()}:indexnow`)
    .digest('hex')
    .slice(0, 32)
}

/** Avisa a Bing y demás buscadores con IndexNow (Google no participa). Devuelve las URLs enviadas. */
export async function submitIndexNow() {
  const site = new URL(siteUrl())
  if (site.protocol !== 'https:') return { status: null, urls: [] }
  const companies = await activeCompanies()
  const urls = companies.map((c) => companyPageUrl(c.slug))
  if (urls.length === 0) return { status: null, urls }
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: site.host, key: indexNowKey(), urlList: urls }),
    signal: AbortSignal.timeout(15_000),
  })
  return { status: res.status, urls }
}
