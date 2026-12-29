import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize, sep } from 'node:path'
import app from '@adonisjs/core/services/app'
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import logger from '@adonisjs/core/services/logger'
import { companyPage, indexNowKey, plainPage, robotsTxt, sitemapXml } from '#services/seo'

/**
 * Producción en un solo servicio: el mismo servidor entrega el frontend (React) y la API.
 *
 * - /api/...  → la API. Se quita el prefijo antes de buscar la ruta, igual que el proxy de Vite
 *               en desarrollo, así las rutas del backend no cambian.
 * - /health   → comprobación de salud de Railway.
 * - /robots.txt, /sitemap.xml y la clave de IndexNow → generados para los buscadores (services/seo).
 * - /c/:slug  → index.html con los datos de la empresa ya escritos; 404 si no existe.
 * - el resto  → archivo del build del frontend (carpeta public/) o, si no existe, index.html,
 *               para que React Router resuelva /c/:slug, /estimates, /contracts, etc.
 *
 * Solo actúa si existe public/index.html (lo copia el Dockerfile). En desarrollo y en las
 * pruebas esa carpeta no existe y el middleware no hace nada.
 */
const ROOT = app.makePath('public')
const INDEX = join(ROOT, 'index.html')
const ENABLED = existsSync(INDEX)
const INDEX_HTML = ENABLED ? readFileSync(INDEX, 'utf8') : ''

function isFile(path: string) {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

export default class FrontendMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    if (!ENABLED) return next()

    const parsed = ctx.request.parsedUrl
    const pathname = parsed.pathname ?? '/'

    if (pathname === '/api' || pathname.startsWith('/api/')) {
      // El router busca la ruta con request.url(), que lee parsedUrl.pathname
      parsed.pathname = pathname.slice(4) || '/'
      return next()
    }
    if (pathname === '/health') return next()

    // Fuera de /api solo se lee el frontend: la API no queda expuesta por otra ruta
    const method = ctx.request.method()
    if (method !== 'GET' && method !== 'HEAD') {
      ctx.response
        .status(404)
        .json({ errors: [{ code: 'E_ROUTE_NOT_FOUND', message: 'Not found' }] })
      return
    }

    if (pathname === '/robots.txt' || pathname === `/${indexNowKey()}.txt`) {
      ctx.response.header('Content-Type', 'text/plain; charset=utf-8')
      return ctx.response.send(pathname === '/robots.txt' ? robotsTxt() : indexNowKey())
    }
    if (pathname === '/sitemap.xml') {
      const xml = await sitemapXml()
      ctx.response.header('Content-Type', 'application/xml; charset=utf-8')
      ctx.response.header('Cache-Control', 'public, max-age=3600')
      return ctx.response.send(xml)
    }

    // Archivo estático, sin salir de public/ (normalize + prefijo evita ../)
    let file: string | null = null
    try {
      const candidate = normalize(join(ROOT, decodeURIComponent(pathname)))
      if (candidate.startsWith(ROOT + sep) && isFile(candidate)) file = candidate
    } catch {
      /* URL mal codificada: se sirve index.html */
    }

    const res = ctx.response
    res.header('X-Content-Type-Options', 'nosniff')
    res.header('Referrer-Policy', 'strict-origin-when-cross-origin')
    if (file && file !== INDEX) {
      // Los archivos de /assets llevan hash en el nombre: se pueden guardar en caché para siempre
      res.header(
        'Cache-Control',
        pathname.startsWith('/assets/')
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=3600'
      )
      return res.download(file)
    }
    // Rutas de la app (sin extensión) y archivos inexistentes → index.html, nunca en caché
    if (extname(pathname) && !file && pathname.startsWith('/assets/')) {
      res.status(404).send('Not found')
      return
    }
    res.header('Cache-Control', 'no-cache')
    res.header('X-Frame-Options', 'SAMEORIGIN')
    res.header('Content-Type', 'text/html; charset=utf-8')

    const slug = pathname.match(/^\/c\/([^/]+)\/?$/)?.[1]
    if (slug) {
      try {
        const html = await companyPage(INDEX_HTML, decodeURIComponent(slug))
        if (html) return res.send(html)
        res.status(404)
      } catch (error) {
        // Sin base de datos la página igual carga: React muestra el error
        if (!(error instanceof URIError)) logger.error({ err: error }, 'SEO de la página pública')
        return res.send(plainPage(INDEX_HTML))
      }
    }
    // Login, panel y páginas inexistentes: fuera de los buscadores
    res.header('X-Robots-Tag', 'noindex')
    return res.send(plainPage(INDEX_HTML))
  }
}
