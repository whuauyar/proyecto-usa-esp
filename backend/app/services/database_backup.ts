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
 * Backup y restauración de toda la base de datos (superadmin).
 *
 * El archivo es texto comprimido (.gz) y contiene SOLO datos, nunca SQL: así un archivo
 * manipulado no puede ejecutar nada en el servidor. Una línea por registro:
 *
 *   {"format":"proyecto-usa-esp-backup","version":1,"createdAt":…,"migrations":[…],"tables":{…}}
 *   ["companies",{"id":1,…}]
 *   {"end":true,"rows":{"companies":1,…}}
 *
 * La estructura la ponen las migraciones, y por eso un backup antiguo sirve aunque la base
 * haya cambiado: se crea la estructura de entonces, se cargan los datos y se aplican las
 * migraciones que faltan.
 *
 * No incluye las fotos ni los demás archivos: están en el bucket.
 */
const FORMAT = 'proyecto-usa-esp-backup'
const VERSION = 1

const STAGING = 'restore_staging'
const MIGRATION_TABLES = ['adonis_schema', 'adonis_schema_versions']
/** Sesiones, claves temporales y contadores: no se guardan (tras restaurar, todos vuelven a entrar) */
const EPHEMERAL_TABLES = ['auth_access_tokens', 'password_reset_tokens', 'rate_limits']

const FETCH_ROWS = 500
const INSERT_ROWS = 500
const INSERT_CHARS = 4_000_000
const MAX_TEXT_BYTES = 1024 * 1024 * 1024

export const SAFETY_PREFIX = 'backups/safety'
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
  counts: Record<string, number>
  /** Correos de los superadmins activos del backup */
  superadmins: string[]
}

const quote = (name: string) => `"${name.replace(/"/g, '""')}"`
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

/** Escribe el backup usando la transacción recibida (que fija la foto de los datos) */
async function dump(trx: TransactionClientContract): Promise<Buffer> {
  const names = (await tablesOf(trx, 'public')).filter(
    (name) => !MIGRATION_TABLES.includes(name) && !EPHEMERAL_TABLES.includes(name)
  )
  const tables: Record<string, string[]> = {}
  for (const name of names) tables[name] = await columnsOf(trx, 'public', name)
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
  for (const name of names) {
    rows[name] = 0
    // El texto JSON sale tal cual de PostgreSQL: importes y fechas no pierden precisión
    await trx.rawQuery(
      `DECLARE backup_rows NO SCROLL CURSOR FOR SELECT to_jsonb(t)::text AS row FROM public.${quote(name)} t`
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

/** Backup completo y consistente, aunque alguien esté guardando datos en ese momento */
export async function createBackup() {
  const bytes = await db.transaction((trx) => dump(trx), {
    isolationLevel: 'repeatable read',
    readOnly: true,
  })
  return { name: `backup-${stamp()}.gz`, bytes }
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

/** Comprueba el archivo completo sin tocar la base de datos */
export async function inspectBackup(path: string): Promise<BackupSummary> {
  const superadmins: string[] = []
  const { header, counts } = await readBackup(
    path,
    () => {},
    (table, text) => {
      const row = parse(text)
      if (table === 'users' && row.role === 'superadmin' && row.is_active)
        superadmins.push(row.email)
    }
  )
  const known = new Set(await knownMigrations())
  if (header.migrations.some((name) => !known.has(name))) {
    throw new AppError('E_BACKUP_NEWER', 422)
  }
  // Sin un superadmin activo nadie podría volver a entrar a administrar
  if (!superadmins.length) throw new AppError('E_BACKUP_NO_SUPERADMIN', 422)
  return { createdAt: header.createdAt, counts, superadmins }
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

async function loadRows(trx: TransactionClientContract, path: string) {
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
        // Una tabla que no crean las migraciones no se toca: sigue como está en la base actual
        if (!staging.includes(name)) {
          logger.warn({ table: name }, 'backup table is not managed by migrations; skipped')
          continue
        }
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

  for (const key of foreignKeys) {
    await trx.rawQuery(
      `ALTER TABLE ${quote(key.table)} ADD CONSTRAINT ${quote(key.name)} ${key.definition}`
    )
  }

  // Los próximos id continúan después del mayor
  const { rows: serials } = await trx.rawQuery(
    `SELECT table_name AS "table", column_name AS "column",
            pg_get_serial_sequence(quote_ident(table_schema) || '.' || quote_ident(table_name), column_name) AS sequence
       FROM information_schema.columns
      WHERE table_schema = ?`,
    [STAGING]
  )
  for (const { table: name, column, sequence } of serials) {
    if (!sequence || MIGRATION_TABLES.includes(name)) continue
    await trx.rawQuery(
      `SELECT setval(?::regclass, COALESCE(MAX(${quote(column)}), 1), MAX(${quote(column)}) IS NOT NULL) FROM ${quote(name)}`,
      [sequence]
    )
  }
}

async function saveSafetyCopy(bytes: Buffer) {
  const name = `before-restore-${stamp()}.gz`
  let timer: NodeJS.Timeout
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error('safety copy upload timed out')),
      SAFETY_UPLOAD_TIMEOUT
    )
  })
  try {
    await Promise.race([drive.use().put(`${SAFETY_PREFIX}/${name}`, bytes), timeout])
  } catch (error) {
    logger.error({ err: error }, 'could not save the safety copy; restore cancelled')
    throw new AppError('E_BACKUP_SAFETY_COPY', 503)
  } finally {
    clearTimeout(timer!)
  }
  return name
}

/** Cambia los datos actuales por los restaurados: o se hace todo o no cambia nada */
async function swap() {
  return db.transaction(async (trx) => {
    await trx.rawQuery(`SET LOCAL lock_timeout = '20s'`)
    const live = await tablesOf(trx, 'public')
    await trx.rawQuery(
      `LOCK TABLE ${live.map((name) => `public.${quote(name)}`).join(', ')} IN ACCESS EXCLUSIVE MODE`
    )
    // Con las tablas bloqueadas, la copia previa contiene hasta el último cambio guardado
    const safetyCopy = await saveSafetyCopy(await dump(trx))

    const restored = await tablesOf(trx, STAGING)
    const replaced = restored.filter((name) => live.includes(name))
    await trx.rawQuery(`DROP TABLE ${replaced.map((name) => `public.${quote(name)}`).join(', ')}`)
    for (const name of restored) {
      await trx.rawQuery(`ALTER TABLE ${STAGING}.${quote(name)} SET SCHEMA public`)
    }
    // Sin CASCADE a propósito: si quedara algo sin mover, falla y se deshace todo
    await trx.rawQuery(`DROP SCHEMA ${STAGING}`)
    return safetyCopy
  })
}

let restoring = false

export async function restoreBackup(path: string) {
  if (restoring) throw new AppError('E_BACKUP_BUSY', 409)
  restoring = true
  const connectionName = 'restore'
  try {
    const summary = await inspectBackup(path)
    const header = parseHeader((await linesOf(path).next()).value as string)

    await db.rawQuery(`DROP SCHEMA IF EXISTS ${STAGING} CASCADE`)
    await db.rawQuery(`CREATE SCHEMA ${STAGING}`)
    const config = db.getRawConnection(db.primaryConnectionName)!.config
    db.manager.add(connectionName, { ...config, searchPath: [STAGING] } as typeof config)

    try {
      await migrateStaging(connectionName, new Set(header.migrations))
      await db.connection(connectionName).transaction((trx) => loadRows(trx, path))
      await migrateStaging(connectionName)
    } catch (error) {
      if (error instanceof AppError) throw error
      // Datos que no cumplen la estructura (relaciones rotas, valores no válidos…)
      logger.error({ err: error }, 'backup could not be loaded')
      throw invalid()
    } finally {
      await db.manager.close(connectionName, true)
    }

    const safetyCopy = await swap()
    logger.info({ backup: summary.createdAt, safetyCopy }, 'database restored')
    await pruneSafetyCopies().catch((err) => logger.warn({ err }, 'could not prune safety copies'))
    return { ...summary, safetyCopy }
  } finally {
    await db
      .rawQuery(`DROP SCHEMA IF EXISTS ${STAGING} CASCADE`)
      .catch((err) => logger.warn({ err }, 'could not remove the restore schema'))
    restoring = false
  }
}

/* ------------------------------- Copias previas ------------------------------- */

/** Copias automáticas hechas antes de cada restauración, la más reciente primero */
export async function listSafetyCopies() {
  const names: string[] = []
  try {
    const { objects } = await drive.use().listAll(`${SAFETY_PREFIX}/`)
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

export const SAFETY_NAME = /^before-restore-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z\.gz$/

async function pruneSafetyCopies() {
  const copies = await listSafetyCopies()
  for (const { name } of copies.slice(SAFETY_KEEP)) {
    await drive.use().delete(`${SAFETY_PREFIX}/${name}`)
  }
}

/** Registros actuales de cada tabla que entra en el backup */
export async function currentCounts() {
  return db.transaction(async (trx) => {
    const counts: Record<string, number> = {}
    for (const name of await tablesOf(trx, 'public')) {
      if (MIGRATION_TABLES.includes(name) || EPHEMERAL_TABLES.includes(name)) continue
      const { rows } = await trx.rawQuery(`SELECT count(*)::int AS n FROM public.${quote(name)}`)
      counts[name] = rows[0].n
    }
    return counts
  })
}
