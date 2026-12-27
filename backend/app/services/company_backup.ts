import { createReadStream } from 'node:fs'
import { open } from 'node:fs/promises'
import { pipeline } from 'node:stream'
import { StringDecoder } from 'node:string_decoder'
import { createGunzip, createGzip } from 'node:zlib'
import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import drive from '@adonisjs/drive/services/main'
import db from '@adonisjs/lucid/services/db'
import { MigrationRunner } from '@adonisjs/lucid/migration'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import AppError from '#exceptions/app_error'

/**
 * Backup y restauración de los datos de UNA empresa.
 *
 * El archivo es texto comprimido (.gz) y contiene SOLO datos, nunca SQL: así un archivo
 * manipulado no puede ejecutar nada en el servidor. Una línea por registro:
 *
 *   {"format":"proyecto-usa-esp-backup","version":1,"createdAt":…,"migrations":[…],"tables":{…}}
 *   ["companies",{"id":1,…}]
 *   {"end":true,"rows":{"companies":1,…}}
 *
 * La estructura la ponen las migraciones, y por eso un backup antiguo sirve aunque la base
 * haya cambiado: en un esquema aparte se crea la estructura de entonces, se cargan los datos y
 * se aplican las migraciones que faltan. Después se reemplazan solo las filas de la empresa.
 *
 * Los backups completos (de todas las empresas) que se generaban antes tienen el mismo formato y
 * también sirven: se toma de ellos solo la empresa elegida.
 *
 * No incluye las fotos ni los demás archivos: están en el bucket.
 */
const FORMAT = 'proyecto-usa-esp-backup'
const VERSION = 1

const STAGING = 'restore_staging'
const MIGRATION_TABLES = ['adonis_schema', 'adonis_schema_versions']

/**
 * Tablas con los datos de una empresa: cada una después de las que referencia. Las que no tienen
 * company_id indican su tabla padre. Al crear una tabla nueva hay que añadirla aquí o en
 * NOT_INCLUDED (una prueba lo comprueba).
 */
const COMPANY_TABLES: { name: string; parent?: [column: string, table: string] }[] = [
  { name: 'portfolio_categories' },
  { name: 'customers' },
  { name: 'jobs' },
  { name: 'job_photos' },
  { name: 'estimates' },
  { name: 'estimate_lines', parent: ['estimate_id', 'estimates'] },
  { name: 'invoices' },
  { name: 'invoice_lines', parent: ['invoice_id', 'invoices'] },
  { name: 'contracts' },
  { name: 'contract_payments', parent: ['contract_id', 'contracts'] },
  { name: 'receipts' },
  { name: 'receipt_edits', parent: ['receipt_id', 'receipts'] },
  { name: 'document_photos' },
  { name: 'document_sends' },
  { name: 'ratings' },
  { name: 'contact_requests' },
  { name: 'company_document_texts' },
]

/** Siguen como están al restaurar: accesos, clave del correo y enlaces ya enviados o revocados */
const NOT_INCLUDED = [
  'users',
  'company_mail_settings',
  'document_links',
  'auth_access_tokens',
  'password_reset_tokens',
  'rate_limits',
]

/** Referencias a una tabla posterior: se completan cuando ya están todas las filas */
const LATE_REFERENCES = [{ table: 'jobs', column: 'cover_photo_id' }]

/** De la ficha no se restaura lo que gestiona el superadmin (dirección pública y activación) */
const COMPANY_KEPT = ['id', 'slug', 'is_active', 'created_at']
/** Al reemplazar uno de estos archivos se borra el anterior: solo se restaura si aún existe */
const COMPANY_FILES = [
  'logo_path',
  'hero_bg_image_path',
  'hero_bg_video_path',
  'hero_media_image_path',
  'hero_media_video_path',
  'estimate_template_path',
]
const PHOTO_TABLES = ['job_photos', 'document_photos']

const FETCH_ROWS = 500
const INSERT_ROWS = 500
const INSERT_CHARS = 4_000_000
const MAX_TEXT_BYTES = 1024 * 1024 * 1024

const safetyFolder = (companyId: number) => `backups/companies/${companyId}`
const SAFETY_KEEP = 5
const SAFETY_UPLOAD_TIMEOUT = 60_000

interface BackupHeader {
  format: string
  version: number
  createdAt: string
  migrations: string[]
  tables: Record<string, string[]>
}

export interface BackupSummary {
  createdAt: string
  companyName: string
  /** Registros de la empresa en el backup (solo tablas con company_id) */
  counts: Record<string, number>
  /** Archivos de las fotos que menciona el backup */
  photoPaths: string[]
}

const quote = (name: string) => `"${name.replace(/"/g, '""')}"`
/** Condición SQL que limita una tabla a la empresa (parámetro: su id) */
function scopeOf(schema: string, { parent }: (typeof COMPANY_TABLES)[number]) {
  if (!parent) return 'company_id = ?'
  return `${parent[0]} IN (SELECT id FROM ${schema}.${parent[1]} WHERE company_id = ?)`
}

const invalid = () => new AppError('E_BACKUP_INVALID', 422)

/* ---------------------------------- Generar ---------------------------------- */

async function tablesOf(client: TransactionClientContract, schema: string) {
  const { rows } = await client.rawQuery(
    `SELECT c.relname AS name
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = ? AND c.relkind = 'r'
        AND NOT EXISTS (SELECT 1 FROM pg_depend d
                         WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid AND d.deptype = 'e')
      ORDER BY c.relname`,
    [schema]
  )
  return rows.map((r: { name: string }) => r.name) as string[]
}

async function columnsOf(client: TransactionClientContract, schema: string, table: string) {
  const { rows } = await client.rawQuery(
    `SELECT a.attname AS name
       FROM pg_attribute a
       JOIN pg_class c ON c.oid = a.attrelid
       JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = ? AND c.relname = ? AND a.attnum > 0
        AND NOT a.attisdropped AND a.attgenerated = ''
      ORDER BY a.attnum`,
    [schema, table]
  )
  return rows.map((r: { name: string }) => r.name) as string[]
}

/** Escribe el backup de la empresa usando la transacción recibida (que fija la foto de los datos) */
async function dump(trx: TransactionClientContract, companyId: number): Promise<Buffer> {
  const sources = [
    { name: 'companies', where: 'id = ?' },
    ...COMPANY_TABLES.map((table) => ({ name: table.name, where: scopeOf('public', table) })),
  ]
  const tables: Record<string, string[]> = {}
  for (const { name } of sources) tables[name] = await columnsOf(trx, 'public', name)
  const migrations = await trx.from('public.adonis_schema').select('name').orderBy('id')

  const gzip = createGzip()
  const chunks: Buffer[] = []
  gzip.on('data', (chunk) => chunks.push(chunk))
  const finished = new Promise<void>((resolve, reject) => {
    gzip.on('end', resolve)
    gzip.on('error', reject)
  })
  const write = async (text: string) => {
    if (!gzip.write(text)) await new Promise((resolve) => gzip.once('drain', resolve))
  }

  const header: BackupHeader = {
    format: FORMAT,
    version: VERSION,
    createdAt: new Date().toISOString(),
    migrations: migrations.map((m) => m.name),
    tables,
  }
  await write(JSON.stringify(header) + '\n')

  const rows: Record<string, number> = {}
  for (const { name, where } of sources) {
    rows[name] = 0
    // El texto JSON sale tal cual de PostgreSQL: importes y fechas no pierden precisión
    await trx.rawQuery(
      `DECLARE backup_rows NO SCROLL CURSOR FOR SELECT to_jsonb(t)::text AS row FROM public.${quote(name)} t WHERE ${where}`,
      [companyId]
    )
    for (;;) {
      const batch = (await trx.rawQuery(`FETCH ${FETCH_ROWS} FROM backup_rows`)).rows as {
        row: string
      }[]
      if (!batch.length) break
      rows[name] += batch.length
      await write(batch.map((r) => `[${JSON.stringify(name)},${r.row}]\n`).join(''))
    }
    await trx.rawQuery('CLOSE backup_rows')
  }
  gzip.end(JSON.stringify({ end: true, rows }) + '\n')
  await finished
  return Buffer.concat(chunks)
}

const stamp = (date = new Date()) => date.toISOString().replace(/[:.]/g, '-')

/** Backup consistente de la empresa, aunque alguien esté guardando datos en ese momento */
export async function createBackup(company: { id: number; slug: string }) {
  const bytes = await db.transaction((trx) => dump(trx, company.id), {
    isolationLevel: 'repeatable read',
    readOnly: true,
  })
  return { name: `backup-${company.slug}-${stamp()}.gz`, bytes }
}

/* ------------------------------------ Leer ------------------------------------ */

/** Líneas del archivo. Acepta también el archivo ya descomprimido (Safari lo hace al descargar) */
async function* linesOf(path: string) {
  const handle = await open(path)
  const magic = Buffer.alloc(2)
  await handle.read(magic, 0, 2, 0)
  await handle.close()

  const file = createReadStream(path)
  const zipped = magic[0] === 0x1f && magic[1] === 0x8b
  const source = zipped ? pipeline(file, createGunzip(), () => {}) : file
  const decoder = new StringDecoder('utf8')
  let pending = ''
  let total = 0
  try {
    for await (const chunk of source) {
      total += (chunk as Buffer).length
      if (total > MAX_TEXT_BYTES) throw new AppError('E_BACKUP_TOO_LARGE', 422)
      const parts = (pending + decoder.write(chunk as Buffer)).split('\n')
      pending = parts.pop()!
      yield* parts
    }
  } catch (error) {
    // Archivo cortado o dañado
    if (error instanceof AppError) throw error
    throw invalid()
  } finally {
    file.destroy()
  }
  if (pending + decoder.end()) yield pending
}

function parse(text: string): any {
  try {
    return JSON.parse(text)
  } catch {
    throw invalid()
  }
}

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string')

function parseHeader(line: string): BackupHeader {
  const header = parse(line)
  if (header?.format !== FORMAT || header.version !== VERSION) throw invalid()
  if (Number.isNaN(Date.parse(header.createdAt)) || !isStringList(header.migrations))
    throw invalid()
  if (!header.tables || !Object.values(header.tables).every(isStringList)) throw invalid()
  return header
}

/** Recorre el archivo entero: cabecera primero y después cada registro (texto JSON intacto) */
async function readBackup(
  path: string,
  onHeader: (header: BackupHeader) => Promise<void> | void,
  onRow: (table: string, row: string) => Promise<void> | void
) {
  let header: BackupHeader | null = null
  let ended = false
  const counts: Record<string, number> = {}
  for await (const line of linesOf(path)) {
    if (ended) throw invalid()
    if (!header) {
      header = parseHeader(line)
      for (const table of Object.keys(header.tables)) counts[table] = 0
      await onHeader(header)
      continue
    }
    const match = /^\["([^"\\]+)",(\{.*\})\]$/.exec(line)
    if (match) {
      if (!Object.hasOwn(counts, match[1])) throw invalid()
      counts[match[1]]++
      await onRow(match[1], match[2])
      continue
    }
    const end = parse(line)
    if (end?.end !== true || !end.rows) throw invalid()
    if (Object.entries(counts).some(([table, n]) => end.rows[table] !== n)) throw invalid()
    ended = true
  }
  if (!header || !ended) throw invalid()
  return { header, counts }
}

async function knownMigrations() {
  const source = new MigrationRunner(db, app, { direction: 'up' }) as any
  const files = (await source.migrationSource.getMigrations()) as { name: string }[]
  return files.map((file) => file.name)
}

/** Comprueba el archivo completo y que traiga esta empresa, sin tocar la base de datos */
export async function inspectBackup(path: string, companyId: number): Promise<BackupSummary> {
  let companyName: string | null = null
  const counts: Record<string, number> = {}
  const photoPaths: string[] = []
  const { header } = await readBackup(
    path,
    () => {},
    (table, text) => {
      const row = parse(text)
      if (table === 'companies' && row.id === companyId) companyName = String(row.name)
      if (row.company_id !== companyId) return
      counts[table] = (counts[table] ?? 0) + 1
      if (PHOTO_TABLES.includes(table)) photoPaths.push(String(row.path))
    }
  )
  const known = new Set(await knownMigrations())
  if (header.migrations.some((name) => !known.has(name))) {
    throw new AppError('E_BACKUP_NEWER', 422)
  }
  if (companyName === null) throw new AppError('E_BACKUP_OTHER_COMPANY', 422)
  return { createdAt: header.createdAt, companyName, counts, photoPaths }
}

/** Fotos del backup cuyo archivo se borró después: al restaurar no se verán */
export async function countMissingPhotos(companyId: number, paths: string[]) {
  const present = new Set<string>()
  for (const table of PHOTO_TABLES) {
    const rows = await db.from(table).where('company_id', companyId).select('path')
    for (const row of rows) present.add(row.path)
  }
  // Solo se pregunta al bucket por las que ya no están en la base
  const doubtful = paths.filter((path) => !present.has(path))
  let missing = 0
  for (let i = 0; i < doubtful.length; i += 20) {
    const found = await Promise.all(
      doubtful.slice(i, i + 20).map((path) => drive.use().exists(path).catch(() => false))
    )
    missing += found.filter((exists) => !exists).length
  }
  return missing
}

/* ---------------------------------- Restaurar ---------------------------------- */

/** Ejecuta las migraciones en el esquema temporal; con `only`, solo esas */
async function migrateStaging(connectionName: string, only?: Set<string>) {
  const runner = new MigrationRunner(db, app, { direction: 'up', connectionName })
  if (only) {
    const source = (runner as any).migrationSource
    const all = await source.getMigrations()
    source.getMigrations = async () => all.filter((file: { name: string }) => only.has(file.name))
  }
  await runner.run()
  if (runner.error) throw runner.error
}

async function loadRows(trx: TransactionClientContract, path: string, companyId: number) {
  const staging = (await tablesOf(trx, STAGING)).filter((name) => !MIGRATION_TABLES.includes(name))

  // Las claves foráneas se quitan para cargar en cualquier orden y se vuelven a crear al final,
  // momento en que PostgreSQL comprueba que todas las relaciones existen.
  const { rows: foreignKeys } = await trx.rawQuery(
    `SELECT c.relname AS "table", k.conname AS name, pg_get_constraintdef(k.oid) AS definition
       FROM pg_constraint k
       JOIN pg_class c ON c.oid = k.conrelid
       JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = ? AND k.contype = 'f'`,
    [STAGING]
  )
  for (const key of foreignKeys) {
    await trx.rawQuery(`ALTER TABLE ${quote(key.table)} DROP CONSTRAINT ${quote(key.name)}`)
  }
  await trx.rawQuery(`TRUNCATE ${staging.map(quote).join(', ')}`)

  const columns: Record<string, string> = {}
  let table = ''
  let batch: string[] = []
  let chars = 0
  const flush = async () => {
    if (!batch.length) return
    await trx.rawQuery(
      `INSERT INTO ${quote(table)} (${columns[table]})
       SELECT ${columns[table]} FROM jsonb_populate_recordset(NULL::${quote(table)}, ?::jsonb)`,
      [`[${batch.join(',')}]`]
    )
    batch = []
    chars = 0
  }

  await readBackup(
    path,
    async (header) => {
      for (const [name, list] of Object.entries(header.tables)) {
        if (NOT_INCLUDED.includes(name)) continue
        if (!staging.includes(name)) throw invalid()
        const existing = await columnsOf(trx, STAGING, name)
        if (!list.length || list.some((column) => !existing.includes(column))) throw invalid()
        columns[name] = list.map(quote).join(', ')
      }
    },
    async (name, row) => {
      if (!Object.hasOwn(columns, name)) return
      if (name !== table || batch.length >= INSERT_ROWS || chars >= INSERT_CHARS) await flush()
      table = name
      batch.push(row)
      chars += row.length
    }
  )
  await flush()

  // Fuera lo de otras empresas. Al volver a crear las claves foráneas, PostgreSQL comprueba que
  // ninguna fila de esta empresa dependa de lo que se acaba de quitar.
  const scoped = COMPANY_TABLES.filter(({ name }) => staging.includes(name)).reverse()
  for (const table of scoped) {
    await trx.rawQuery(
      `DELETE FROM ${quote(table.name)} WHERE (${scopeOf(STAGING, table)}) IS NOT TRUE`,
      [companyId]
    )
  }
  await trx.rawQuery('DELETE FROM companies WHERE id <> ?', [companyId])

  // Un archivo manipulado no puede apuntar a las fotos o archivos de otra empresa
  const folder = `companies/${companyId}/`
  for (const name of PHOTO_TABLES.filter((photos) => staging.includes(photos))) {
    const { rows } = await trx.rawQuery(
      `SELECT 1 FROM ${quote(name)} WHERE NOT starts_with(path, ?) OR path LIKE '%..%' LIMIT 1`,
      [folder]
    )
    if (rows.length) throw invalid()
  }

  // Los usuarios no se restauran: las referencias a quien ya no existe quedan vacías
  const { rows: userColumns } = await trx.rawQuery(
    `SELECT a.attname AS name
       FROM pg_attribute a JOIN pg_attribute p ON p.attname = a.attname AND p.attnum > 0
      WHERE a.attrelid = ?::regclass AND p.attrelid = 'public.users'::regclass
        AND a.attnum > 0 AND NOT a.attisdropped AND NOT p.attisdropped`,
    [`${STAGING}.users`]
  )
  const list = userColumns.map((column: { name: string }) => quote(column.name)).join(', ')
  await trx.rawQuery(
    `INSERT INTO users (${list}) SELECT ${list} FROM public.users WHERE company_id = ?`,
    [companyId]
  )
  for (const key of foreignKeys) {
    const column = /^FOREIGN KEY \((\w+)\) REFERENCES (?:\w+\.)?users\(/.exec(key.definition)?.[1]
    if (!column || NOT_INCLUDED.includes(key.table)) continue
    await trx.rawQuery(
      `UPDATE ${quote(key.table)} SET ${quote(column)} = NULL
        WHERE ${quote(column)} NOT IN (SELECT id FROM users)`
    )
  }

  for (const key of foreignKeys) {
    await trx.rawQuery(
      `ALTER TABLE ${quote(key.table)} ADD CONSTRAINT ${quote(key.name)} ${key.definition}`
    )
  }
}

async function saveSafetyCopy(bytes: Buffer, companyId: number) {
  const name = `before-restore-${stamp()}.gz`
  let timer: NodeJS.Timeout
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error('safety copy upload timed out')),
      SAFETY_UPLOAD_TIMEOUT
    )
  })
  try {
    await Promise.race([drive.use().put(`${safetyFolder(companyId)}/${name}`, bytes), timeout])
  } catch (error) {
    logger.error({ err: error }, 'could not save the safety copy; restore cancelled')
    throw new AppError('E_BACKUP_SAFETY_COPY', 503)
  } finally {
    clearTimeout(timer!)
  }
  return name
}

/** Archivos de la ficha del backup que ya no están en el bucket */
async function missingCompanyFiles(trx: TransactionClientContract, companyId: number) {
  const company = await trx.from(`${STAGING}.companies`).where('id', companyId).firstOrFail()
  const missing: string[] = []
  for (const column of COMPANY_FILES) {
    const path = company[column] as string | null
    if (!path) continue
    const own = path.startsWith(`companies/${companyId}/`) && !path.includes('..')
    if (!own) throw invalid()
    if (!(await drive.use().exists(path))) missing.push(column)
  }
  return missing
}

/** Reemplaza las filas de la empresa por las restauradas: o se hace todo o no cambia nada */
async function replaceCompany(companyId: number) {
  return db.transaction(async (trx) => {
    await trx.rawQuery(`SET LOCAL lock_timeout = '20s'`)
    // Se puede seguir leyendo; los guardados esperan a que termine
    const tables = ['companies', ...COMPANY_TABLES.map(({ name }) => name)]
    await trx.rawQuery(
      `LOCK TABLE ${tables.map((name) => `public.${name}`).join(', ')} IN EXCLUSIVE MODE`
    )
    const safetyCopy = await saveSafetyCopy(await dump(trx, companyId), companyId)

    for (const table of [...COMPANY_TABLES].reverse()) {
      await trx.rawQuery(`DELETE FROM public.${table.name} WHERE ${scopeOf('public', table)}`, [
        companyId,
      ])
    }
    for (const { name } of COMPANY_TABLES) {
      const late = LATE_REFERENCES.filter((reference) => reference.table === name)
      const columns = (await columnsOf(trx, 'public', name))
        .filter((column) => !late.some((reference) => reference.column === column))
        .map(quote)
        .join(', ')
      await trx.rawQuery(
        `INSERT INTO public.${name} (${columns}) SELECT ${columns} FROM ${STAGING}.${name}`
      )
      // Solo hace falta si el archivo viene de otra base: los id nuevos van después del mayor
      await trx.rawQuery(
        `SELECT setval(s.id, m.id)
           FROM (SELECT pg_get_serial_sequence('public.${name}', 'id')::regclass AS id) s,
                (SELECT MAX(id) AS id FROM public.${name}) m
          WHERE m.id > COALESCE(pg_sequence_last_value(s.id), 0)`
      )
    }
    for (const { table, column } of LATE_REFERENCES) {
      await trx.rawQuery(
        `UPDATE public.${table} t SET ${column} = s.${column}
           FROM ${STAGING}.${table} s WHERE s.id = t.id AND s.${column} IS NOT NULL`
      )
    }

    const kept = [...COMPANY_KEPT, ...(await missingCompanyFiles(trx, companyId))]
    const columns = (await columnsOf(trx, 'public', 'companies')).filter(
      (column) => !kept.includes(column)
    )
    await trx.rawQuery(
      `UPDATE public.companies c SET ${columns.map((column) => `${quote(column)} = s.${quote(column)}`).join(', ')}
         FROM ${STAGING}.companies s WHERE s.id = c.id AND c.id = ?`,
      [companyId]
    )
    return safetyCopy
  })
}

let restoring = false

/** Los datos no cumplen la estructura: relaciones rotas, id de otra empresa, valores no válidos… */
const isDataError = (error: any) => /^2[23]/.test(String(error?.code ?? ''))

export async function restoreBackup(path: string, companyId: number) {
  if (restoring) throw new AppError('E_BACKUP_BUSY', 409)
  restoring = true
  const connectionName = 'restore'
  try {
    const summary = await inspectBackup(path, companyId)
    const header = parseHeader((await linesOf(path).next()).value as string)

    await db.rawQuery(`DROP SCHEMA IF EXISTS ${STAGING} CASCADE`)
    await db.rawQuery(`CREATE SCHEMA ${STAGING}`)
    const config = db.getRawConnection(db.primaryConnectionName)!.config
    db.manager.add(connectionName, { ...config, searchPath: [STAGING] } as typeof config)
    try {
      await migrateStaging(connectionName, new Set(header.migrations))
      await db.connection(connectionName).transaction((trx) => loadRows(trx, path, companyId))
      await migrateStaging(connectionName)
    } finally {
      await db.manager.close(connectionName, true)
    }

    const safetyCopy = await replaceCompany(companyId)
    logger.info({ companyId, backup: summary.createdAt, safetyCopy }, 'company restored')
    await pruneSafetyCopies(companyId).catch((err) =>
      logger.warn({ err }, 'could not prune safety copies')
    )
    return { ...summary, safetyCopy }
  } catch (error) {
    if (!isDataError(error)) throw error
    logger.error({ err: error, companyId }, 'backup could not be loaded')
    throw invalid()
  } finally {
    await db
      .rawQuery(`DROP SCHEMA IF EXISTS ${STAGING} CASCADE`)
      .catch((err) => logger.warn({ err }, 'could not remove the restore schema'))
    restoring = false
  }
}

/* ------------------------------- Copias previas ------------------------------- */

/** Copias automáticas hechas antes de cada restauración, la más reciente primero */
export async function listSafetyCopies(companyId: number) {
  const names: string[] = []
  try {
    const { objects } = await drive.use().listAll(`${safetyFolder(companyId)}/`)
    for (const item of objects) if (item.isFile) names.push(item.name)
  } catch (error) {
    // En disco local la carpeta no existe hasta la primera restauración
    if ((error as any)?.cause?.code !== 'ENOENT') throw error
  }
  return names
    .filter((name) => SAFETY_NAME.test(name))
    .sort()
    .reverse()
    .map((name) => ({
      name,
      createdAt: name
        .slice('before-restore-'.length, -'.gz'.length)
        .replace(/T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z$/, 'T$1:$2:$3.$4Z'),
    }))
}

const SAFETY_NAME = /^before-restore-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z\.gz$/

/** null si no existe o no es una copia de esta empresa */
export async function readSafetyCopy(companyId: number, name: string) {
  const key = `${safetyFolder(companyId)}/${name}`
  if (!SAFETY_NAME.test(name) || !(await drive.use().exists(key))) return null
  return drive.use().getBytes(key)
}

async function pruneSafetyCopies(companyId: number) {
  const copies = await listSafetyCopies(companyId)
  for (const { name } of copies.slice(SAFETY_KEEP)) {
    await drive.use().delete(`${safetyFolder(companyId)}/${name}`)
  }
}

/** Registros actuales de la empresa, para comparar con los del backup */
export async function currentCounts(companyId: number) {
  const counts: Record<string, number> = {}
  for (const { name, parent } of COMPANY_TABLES) {
    if (parent) continue
    const rows = await db.from(name).where('company_id', companyId).count('* as n')
    counts[name] = Number(rows[0].n)
  }
  return counts
}

/** Tablas clasificadas; la prueba comprueba que no falte ninguna */
export const CLASSIFIED_TABLES = [
  'companies',
  ...COMPANY_TABLES.map(({ name }) => name),
  ...NOT_INCLUDED,
  ...MIGRATION_TABLES,
]
