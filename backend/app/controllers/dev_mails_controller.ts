import app from '@adonisjs/core/services/app'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { HttpContext } from '@adonisjs/core/http'
import AppError from '#exceptions/app_error'

/**
 * Solo desarrollo (las rutas no se registran en producción): lista y muestra
 * los correos que MAIL_MAILER=file guardó en backend/tmp/mails.
 */
const SAFE = /^[\w.-]+$/
/** El nombre del archivo empieza con la fecha ISO (con - en lugar de : y .) */
const stampDate = (id: string) => {
  const m = id.match(/^(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z/)
  return m ? `${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z` : null
}

export default class DevMailsController {
  private dir() {
    return app.tmpPath('mails')
  }

  /** GET /dev/mails */
  async index() {
    let files: string[] = []
    try {
      files = await readdir(this.dir())
    } catch {
      return { data: [] }
    }
    const items = await Promise.all(
      files
        .filter((f) => f.endsWith('.json'))
        .sort()
        .reverse()
        .slice(0, 100)
        .map(async (file) => {
          const id = file.replace(/\.json$/, '')
          try {
            const m = JSON.parse(await readFile(join(this.dir(), file), 'utf8'))
            const addr = (list: any) =>
              (Array.isArray(list) ? list : list ? [list] : []).map((a: any) => (typeof a === 'string' ? a : a.address))
            return {
              id,
              date: m.date ?? stampDate(id),
              subject: m.subject ?? '',
              from: addr(m.from)[0] ?? null,
              to: addr(m.to),
              replyTo: addr(m.replyTo)[0] ?? null,
              hasHtml: files.includes(`${id}.html`),
              text: typeof m.text === 'string' ? m.text : null,
            }
          } catch {
            return { id, date: null, subject: '(no se pudo leer)', from: null, to: [], replyTo: null, hasHtml: false, text: null }
          }
        })
    )
    return { data: items }
  }

  /** GET /dev/mails/:id (HTML del correo, para verlo tal cual) */
  async show({ params, response }: HttpContext) {
    const id = String(params.id)
    if (!SAFE.test(id)) throw new AppError('E_ROW_NOT_FOUND', 404)
    try {
      const html = await readFile(join(this.dir(), `${id}.html`), 'utf8')
      response.header('Content-Type', 'text/html; charset=utf-8')
      response.header('Content-Security-Policy', "default-src 'none'; img-src * data:; style-src 'unsafe-inline'")
      return response.send(html)
    } catch {
      throw new AppError('E_ROW_NOT_FOUND', 404)
    }
  }
}
