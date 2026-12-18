import { readdir, readFile, stat } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import drive from '@adonisjs/drive/services/main'
import db from '@adonisjs/lucid/services/db'
import Company from '#models/company'
import Job from '#models/job'
import JobPhoto from '#models/job_photo'
import { generateVariants } from '#services/image_variants'

export const PORTFOLIO_JOB_NAME = 'Portafolio general'
const ALLOWED = new Set(['.jpg', '.jpeg', '.png', '.webp'])
const MAX_BYTES = 8 * 1024 * 1024

/** Firma mínima del archivo: no se confía solo en la extensión */
function looksLikeImage(bytes: Buffer) {
  const jpg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  const png = bytes
    .subarray(0, 8)
    .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  const webp =
    bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP'
  return jpg || png || webp
}

export interface PhotoImportRow {
  file: string
  action: 'create' | 'skip'
  reason?: string
}

/**
 * Importa las fotos de una carpeta como fotos públicas de una obra.
 * Idempotente: una foto con el mismo nombre de archivo ya importada en la
 * empresa se omite. Los archivos de origen solo se leen.
 */
export async function importPhotosFolder(options: {
  folder: string
  companySlug: string
  jobId?: number
  dryRun?: boolean
}) {
  const company = await Company.findByOrFail('slug', options.companySlug)
  const folder = resolve(options.folder)
  const names = (await readdir(folder))
    .filter((n) => ALLOWED.has(extname(n).toLowerCase()))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))

  let job: Job | null = null
  if (options.jobId) {
    job = await Job.query().where('company_id', company.id).where('id', options.jobId).firstOrFail()
  } else {
    job = await Job.query()
      .where('company_id', company.id)
      .where('name', PORTFOLIO_JOB_NAME)
      .first()
  }

  const existing = new Set(
    (
      await db
        .from('job_photos')
        .where('company_id', company.id)
        .whereIn('source_name', names)
        .select('source_name')
    ).map((r) => r.source_name as string)
  )

  const rows: PhotoImportRow[] = []
  for (const name of names) {
    if (existing.has(name)) {
      rows.push({ file: name, action: 'skip', reason: 'ya importada' })
      continue
    }
    const info = await stat(join(folder, name))
    if (info.size > MAX_BYTES) {
      rows.push({ file: name, action: 'skip', reason: 'supera 8 MB' })
      continue
    }
    rows.push({ file: name, action: 'create' })
  }

  if (options.dryRun) {
    return {
      company: company.name,
      job: job?.name ?? `${PORTFOLIO_JOB_NAME} (nueva)`,
      rows,
      dryRun: true,
    }
  }

  if (!job) {
    job = await Job.create({
      companyId: company.id,
      customerId: null,
      name: PORTFOLIO_JOB_NAME,
      workType: 'other',
      status: 'completed',
      description: null,
      address: null,
    })
  }

  const last = await JobPhoto.query().where('job_id', job.id).max('position as max').first()
  let position = Number(last?.$extras.max ?? 0)
  for (const row of rows.filter((r) => r.action === 'create')) {
    const bytes = await readFile(join(folder, row.file))
    if (!looksLikeImage(bytes)) {
      row.action = 'skip'
      row.reason = 'no es una imagen válida'
      continue
    }
    const ext = extname(row.file).toLowerCase().replace('.jpeg', '.jpg')
    const key = `companies/${company.id}/jobs/${job.id}/photo-${randomUUID()}${ext}`
    await drive.use().put(key, bytes)
    const hasVariants = await generateVariants(key, bytes).then(
      () => true,
      () => false
    )
    await JobPhoto.create({
      companyId: company.id,
      jobId: job.id,
      path: key,
      hasVariants,
      caption: null,
      isPublic: true,
      position: ++position,
      sourceName: row.file,
    })
  }

  return { company: company.name, job: job.name, jobId: job.id, rows, dryRun: false }
}
