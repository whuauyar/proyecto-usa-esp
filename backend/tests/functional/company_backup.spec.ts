import { gunzipSync, gzipSync } from 'node:zlib'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import drive from '@adonisjs/drive/services/main'
import db from '@adonisjs/lucid/services/db'
import Company from '#models/company'
import User from '#models/user'
import { CLASSIFIED_TABLES } from '#services/company_backup'

const PASSWORD = 'Secret12345!'
const SUPER = 'super@backup.test'
const NOW = '2026-12-20T10:00:00.123456Z'

type Row = Record<string, any>

const insert = async (table: string, row: Row) =>
  (await db.table(table).insert(row).returning('id'))[0].id as number

/** Una empresa con al menos una fila en cada tabla y con todas las relaciones entre ellas */
async function seedCompany(slug: string) {
  const company = await Company.create({
    name: `Ñandú "${slug}" \\ Co\nLine 2`,
    slug,
    primaryColor: '#1F5C99',
  })
  const user = await User.create({
    email: `admin@${slug}.test`,
    password: PASSWORD,
    fullName: 'Admin',
    role: 'company_admin',
    companyId: company.id,
  })
  const own = { company_id: company.id, created_at: NOW }
  const category = await insert('portfolio_categories', {
    ...own,
    name_es: 'Interior',
    name_en: 'Interior',
    slug: 'interior',
    position: 1,
    is_active: true,
  })
  const customer = await insert('customers', { ...own, name: 'Stand Corporation' })
  const job = await insert('jobs', {
    ...own,
    customer_id: customer,
    name: 'House',
    category_id: category,
  })
  const path = `companies/${company.id}/jobs/${job}/photo-1.jpg`
  await drive.use().put(path, 'photo')
  const photo = await insert('job_photos', { ...own, job_id: job, category_id: category, path })
  await db.from('jobs').where('id', job).update({ cover_photo_id: photo })
  const logo = `companies/${company.id}/logo-1.png`
  await drive.use().put(logo, 'logo')
  await db
    .from('companies')
    .where('id', company.id)
    .update({ hero_bg_photo_id: photo, logo_path: logo })
  const document = { ...own, customer_id: customer, job_id: job, subtotal: 10.1, total: 10.1 }
  const line = { position: 1, amount: 10.1, is_section_header: false }
  const first = await insert('estimates', { ...document, number: 1, issue_date: '2026-12-01' })
  const estimate = await insert('estimates', {
    ...document,
    number: 2,
    issue_date: '2026-12-02',
    copied_from_id: first,
  })
  await insert('estimate_lines', { ...line, estimate_id: estimate })
  const invoice = await insert('invoices', {
    ...document,
    number: 1,
    issue_date: '2026-12-03',
    estimate_id: estimate,
  })
  await insert('invoice_lines', { ...line, invoice_id: invoice })
  const contract = await insert('contracts', {
    ...own,
    kind: 'contract',
    number: 1,
    contract_date: '2026-12-04',
    customer_id: customer,
    job_id: job,
    estimate_id: estimate,
    clauses: JSON.stringify([{ text: 'a\nb' }]),
    status: 'draft',
    locale: 'en',
  })
  await insert('contract_payments', {
    contract_id: contract,
    kind: 'deposit',
    amount: 5,
    position: 1,
  })
  const receipt = await insert('receipts', {
    ...own,
    number: 1,
    receipt_date: '2026-12-05',
    customer_id: customer,
    job_id: job,
    contract_id: contract,
    amount: 5,
    locale: 'en',
    status: 'draft',
  })
  await insert('receipt_edits', {
    receipt_id: receipt,
    user_id: user.id,
    user_name: 'Admin',
    changes: JSON.stringify({ amount: [1, 5] }),
    created_at: NOW,
  })
  await insert('document_photos', { ...own, receipt_id: receipt, stage: 'before', path, position: 1 })
  await insert('document_sends', {
    ...own,
    document_type: 'receipt',
    document_ids: JSON.stringify([receipt]),
    customer_id: customer,
    user_id: user.id,
    channel: 'email',
    recipients: JSON.stringify(['a@b.test']),
    status: 'sent',
  })
  await insert('document_links', {
    ...own,
    document_type: 'receipt',
    document_id: receipt,
    token_hash: `hash-${slug}`,
    expires_at: NOW,
    created_by: user.id,
  })
  await insert('ratings', { ...own, job_id: job, stars: 5, ip_hash: 'x', status: 'approved' })
  await insert('contact_requests', {
    ...own,
    name: 'Ann',
    email: 'ann@b.test',
    message: 'Hi',
    locale: 'en',
    status: 'new',
  })
  await insert('company_document_texts', {
    ...own,
    document_type: 'invoice',
    key: 'notes',
    locale: 'en',
    content: 'Thanks',
    updated_at: NOW,
  })
  await insert('company_mail_settings', {
    ...own,
    host: 'smtp.gmail.com',
    port: 587,
    username: `mail@${slug}.test`,
    password_encrypted: `secret-${slug}`,
    from_address: `mail@${slug}.test`,
  })
  return { company, user, customer, job, photo, receipt, path, logo }
}

async function seed() {
  await User.create({
    email: SUPER,
    password: PASSWORD,
    fullName: 'Super',
    role: 'superadmin',
    companyId: null,
  })
  return { a: await seedCompany('alpha'), b: await seedCompany('beta') }
}

/** Todas las filas de todas las tablas, como texto (sin las sesiones) */
async function snapshot() {
  const out: Record<string, string[]> = {}
  for (const table of CLASSIFIED_TABLES) {
    if (table === 'auth_access_tokens') continue
    const { rows } = await db.rawQuery(`SELECT to_jsonb(t)::text AS row FROM ${table} t ORDER BY 1`)
    out[table] = rows.map((r: Row) => r.row)
  }
  return out
}

const login = async (client: any, email = SUPER) =>
  (await client.post('/auth/login').json({ email, password: PASSWORD })).body().data.token as string

const base = (id: number) => `/admin/companies/${id}/backup`

const download = async (client: any, token: string, url: string) => {
  const res = await client.get(url).bearerToken(token)
  res.assertStatus(200)
  return Buffer.from(res.body())
}

const post = (client: any, token: string, url: string, bytes: Buffer) =>
  client
    .post(url)
    .bearerToken(token)
    .file('file', bytes, { filename: 'backup.gz', contentType: 'application/octet-stream' })

const restore = (client: any, token: string, id: number, bytes: Buffer, password = PASSWORD) =>
  post(client, token, `${base(id)}/restore`, bytes).field('currentPassword', password)

const linesOf = (bytes: Buffer) => gunzipSync(bytes).toString().trimEnd().split('\n')

/** Cambia una fila del archivo (para simular un archivo manipulado) */
const tamper = (bytes: Buffer, table: string, change: (row: Row) => void) =>
  gzipSync(
    linesOf(bytes)
      .map((line) => {
        if (!line.startsWith(`["${table}",`)) return line
        const [, row] = JSON.parse(line)
        change(row)
        return `["${table}",${JSON.stringify(row)}]`
      })
      .join('\n')
  )

const stagingExists = async () => {
  const { rows } = await db.rawQuery(
    `SELECT 1 FROM pg_namespace WHERE nspname = 'restore_staging'`
  )
  return rows.length > 0
}

// Sin transacción global: la restauración usa sus propias conexiones
test.group('Backup por empresa', (group) => {
  group.each.setup(async () => {
    drive.fake()
    const clean = await testUtils.db().truncate()
    return async () => {
      drive.restore()
      await clean()
    }
  })

  test('toda tabla está clasificada: se incluye en el backup o se excluye a propósito', async ({
    assert,
  }) => {
    const { rows } = await db.rawQuery(
      `SELECT tablename AS name FROM pg_tables WHERE schemaname = 'public'`
    )
    assert.sameMembers(
      CLASSIFIED_TABLES,
      rows.map((r: Row) => r.name)
    )
  })

  test('el admin descarga solo su empresa y no puede restaurar', async ({ client, assert }) => {
    const { a, b } = await seed()
    const token = await login(client, 'admin@alpha.test')
    const lines = linesOf(await download(client, token, '/company/backup'))
    const rows = lines.slice(1, -1).map((line) => JSON.parse(line) as [string, Row])
    const tables = new Set(rows.map(([table]) => table))
    assert.isTrue(tables.has('estimate_lines') && tables.has('receipt_edits'))
    for (const [table, row] of rows) {
      if (table === 'companies') assert.equal(row.id, a.company.id)
      if ('company_id' in row) assert.equal(row.company_id, a.company.id)
    }
    assert.lengthOf(
      rows.filter(([table]) => table === 'invoice_lines'),
      1
    )
    // Ni claves de acceso ni la del correo
    for (const table of ['users', 'company_mail_settings', 'document_links']) {
      assert.isFalse(tables.has(table))
    }

    for (const id of [a.company.id, b.company.id]) {
      ;(await client.get(base(id)).bearerToken(token)).assertStatus(403)
      ;(await restore(client, token, id, Buffer.from('x'))).assertStatus(403)
    }
    ;(await client.get('/company/backup')).assertStatus(401)
    ;(await client.get('/admin/database/backup').bearerToken(await login(client))).assertStatus(404)
  })

  test('restaurar una empresa la deja como estaba y no toca las demás', async ({
    client,
    assert,
  }) => {
    const { a } = await seed()
    const token = await login(client)
    const adminToken = await login(client, 'admin@alpha.test')
    const before = await snapshot()
    const backup = await download(client, token, base(a.company.id))
    ;(await restore(client, token, a.company.id, backup)).assertStatus(200)
    assert.deepEqual(await snapshot(), before)

    // Cambios posteriores en la empresa: borrar, editar y crear
    await db.from('receipts').where('id', a.receipt).delete()
    await db.from('estimate_lines').update({ amount: 99 })
    await db.from('companies').where('id', a.company.id).update({ name: 'Changed' })
    await insert('customers', { company_id: a.company.id, name: 'Later', created_at: NOW })
    const changed = await snapshot()

    const inspected = await post(client, token, `${base(a.company.id)}/inspect`, backup)
    inspected.assertStatus(200)
    assert.equal(inspected.body().data.counts.receipts, 1)
    assert.equal(inspected.body().data.current.receipts, 0)
    assert.equal(inspected.body().data.current.customers, 2)
    assert.equal(inspected.body().data.missingPhotos, 0)
    assert.deepEqual(await snapshot(), changed)

    const res = await restore(client, token, a.company.id, backup)
    res.assertStatus(200)
    const after = await snapshot()
    // La línea de la otra empresa conserva su cambio; el resto vuelve a como estaba
    assert.lengthOf(
      after.estimate_lines.filter((row) => row.includes('"amount": 99')),
      1
    )
    assert.deepEqual({ ...after, estimate_lines: [] }, { ...before, estimate_lines: [] })
    assert.isFalse(await stagingExists())
    // Nadie pierde la sesión
    ;(await client.get('/auth/me').bearerToken(adminToken)).assertStatus(200)
    assert.isAbove(
      await insert('customers', { company_id: a.company.id, name: 'Next', created_at: NOW }),
      a.customer
    )

    // La copia previa permite deshacer
    const copies = await client.get(`${base(a.company.id)}/safety-copies`).bearerToken(token)
    const [copy] = copies.body().data
    assert.equal(copy.name, res.body().data.safetyCopy)
    assert.isFalse(Number.isNaN(Date.parse(copy.createdAt)))
    const url = `${base(a.company.id)}/safety-copies/${copy.name}`
    const undo = await download(client, token, url)
    ;(await restore(client, token, a.company.id, undo)).assertStatus(200)
    assert.deepEqual(await snapshot(), changed)
  })

  test('conserva dirección pública, estado, usuarios, correo, enlaces y archivos vigentes', async ({
    client,
    assert,
  }) => {
    const { a } = await seed()
    const token = await login(client)
    const id = a.company.id
    const backup = await download(client, token, base(id))

    await drive.use().delete(a.logo)
    await drive.use().delete(a.path)
    await db.from('document_photos').where('company_id', id).delete()
    await db.from('job_photos').where('company_id', id).delete()
    const now = { slug: 'new-slug', is_active: false, logo_path: `companies/${id}/logo-2.png` }
    await db.from('companies').where('id', id).update(now)
    await db.from('company_mail_settings').where('company_id', id).update({ port: 465 })
    await db.from('document_links').where('company_id', id).update({ revoked_at: NOW })
    await db.from('users').where('id', a.user.id).delete()

    const inspected = await post(client, token, `${base(id)}/inspect`, backup)
    assert.equal(inspected.body().data.missingPhotos, 2)
    ;(await restore(client, token, id, backup)).assertStatus(200)

    const company = await db.from('companies').where('id', id).firstOrFail()
    assert.containsSubset(company, now)
    assert.equal(company.hero_bg_photo_id, a.photo)
    const mail = await db.from('company_mail_settings').where('company_id', id).firstOrFail()
    assert.equal(mail.port, 465)
    const link = await db.from('document_links').where('company_id', id).firstOrFail()
    assert.isNotNull(link.revoked_at)
    // El usuario eliminado no vuelve; lo que hizo queda sin usuario
    assert.isNull(await User.find(a.user.id))
    const edit = await db.from('receipt_edits').where('receipt_id', a.receipt).firstOrFail()
    assert.isNull(edit.user_id)
    assert.equal(edit.user_name, 'Admin')
  })

  test('acepta un backup completo de los que se generaban antes', async ({ client, assert }) => {
    const { a, b } = await seed()
    const token = await login(client)
    const before = await snapshot()
    const one = linesOf(await download(client, token, base(a.company.id)))
    const two = linesOf(await download(client, token, base(b.company.id)))
    const header = JSON.parse(one[0])
    header.tables.users = ['id', 'email']
    const rows = [...one.slice(1, -1), ...two.slice(1, -1), '["users",{"id":999,"email":"x"}]']
    const counts: Record<string, number> = {}
    for (const table of Object.keys(header.tables)) {
      counts[table] = rows.filter((line) => line.startsWith(`["${table}",`)).length
    }
    const full = gzipSync(
      [JSON.stringify(header), ...rows, JSON.stringify({ end: true, rows: counts })].join('\n')
    )

    await db.from('customers').update({ name: 'Changed' })
    ;(await restore(client, token, a.company.id, full)).assertStatus(200)
    const after = await snapshot()
    assert.lengthOf(
      after.customers.filter((row) => row.includes('Changed')),
      1
    )
    assert.deepEqual({ ...after, customers: [] }, { ...before, customers: [] })
  })

  test('acepta el archivo ya descomprimido (Safari)', async ({ client, assert }) => {
    const { a } = await seed()
    const token = await login(client)
    const backup = gunzipSync(await download(client, token, base(a.company.id)))
    const before = await snapshot()
    await db.from('companies').where('id', a.company.id).update({ name: 'Changed' })
    ;(await restore(client, token, a.company.id, backup)).assertStatus(200)
    assert.deepEqual(await snapshot(), before)
  })

  test('un backup antiguo recibe las migraciones que faltan', async ({ client, assert }) => {
    const { a, b } = await seed()
    const token = await login(client)
    const migrations = await db.from('adonis_schema').select('name').orderBy('id')
    const id = a.company.id
    const lines = [
      {
        format: 'proyecto-usa-esp-backup',
        version: 1,
        createdAt: NOW,
        migrations: migrations.slice(0, 7).map((m) => m.name),
        tables: {
          companies: ['id', 'name', 'slug', 'created_at'],
          customers: ['id', 'company_id', 'name', 'created_at'],
        },
      },
      ['companies', { id, name: 'Old', slug: 'old', created_at: NOW }],
      ['customers', { id: a.customer, company_id: id, name: 'Old customer', created_at: NOW }],
      { end: true, rows: { companies: 1, customers: 1 } },
    ]
    const bytes = gzipSync(lines.map((line) => JSON.stringify(line)).join('\n') + '\n')
    ;(await restore(client, token, id, bytes)).assertStatus(200)
    const company = await Company.findOrFail(id)
    assert.equal(company.name, 'Old')
    assert.equal(company.slug, 'alpha')
    const customers = await db.from('customers').where('company_id', id)
    assert.lengthOf(customers, 1)
    // La migración que numera a los clientes también se aplicó
    assert.isNotNull(customers[0].external_code)
    assert.lengthOf(await db.from('estimates').where('company_id', id), 0)
    assert.lengthOf(await db.from('estimates').where('company_id', b.company.id), 2)
  })

  test('un archivo no válido, manipulado o de otra empresa no cambia nada', async ({
    client,
    assert,
  }) => {
    const { a, b } = await seed()
    const token = await login(client)
    const backup = await download(client, token, base(a.company.id))
    const other = await download(client, token, base(b.company.id))
    const lines = linesOf(backup)
    const edit = (change: (header: Row) => void) => {
      const header = JSON.parse(lines[0])
      change(header)
      return gzipSync([JSON.stringify(header), ...lines.slice(1)].join('\n'))
    }

    const cases: [string, Buffer][] = [
      ['E_BACKUP_INVALID', Buffer.from('hello')],
      ['E_BACKUP_INVALID', backup.subarray(0, backup.length - 40)],
      ['E_BACKUP_INVALID', gzipSync(lines.slice(0, -1).join('\n'))],
      ['E_BACKUP_INVALID', gzipSync(lines.filter((l) => !l.startsWith('["ratings"')).join('\n'))],
      ['E_BACKUP_INVALID', edit((h) => h.tables.customers.push('x"; DROP TABLE users; --'))],
      ['E_BACKUP_NEWER', edit((h) => h.migrations.push('database/migrations/9999_future'))],
      ['E_BACKUP_OTHER_COMPANY', other],
      // Obra de esta empresa con un cliente de la otra
      ['E_BACKUP_INVALID', tamper(backup, 'jobs', (r) => (r.customer_id = b.customer))],
      // Fila con el id de una fila de la otra empresa
      ['E_BACKUP_INVALID', tamper(backup, 'ratings', (r) => (r.id = r.id + 1))],
      // Archivos de la otra empresa
      ['E_BACKUP_INVALID', tamper(backup, 'job_photos', (r) => (r.path = b.path))],
      ['E_BACKUP_INVALID', tamper(backup, 'companies', (r) => (r.logo_path = b.logo))],
    ]
    const before = await snapshot()
    for (const [code, bytes] of cases) {
      const res = await restore(client, token, a.company.id, bytes)
      res.assertStatus(422)
      assert.equal(res.body().errors[0].code, code)
      assert.deepEqual(await snapshot(), before)
    }

    const wrong = await restore(client, token, a.company.id, backup, 'not-my-password')
    wrong.assertStatus(422)
    assert.equal(wrong.body().errors[0].rule, 'currentPassword')
    assert.deepEqual(await snapshot(), before)
    assert.isFalse(await stagingExists())
  })

  test('si no se puede guardar la copia previa, no se restaura', async ({ client, assert }) => {
    const { a } = await seed()
    const token = await login(client)
    const backup = await download(client, token, base(a.company.id))
    await db.from('companies').update({ name: 'Current' })
    const before = await snapshot()
    const disk = drive.use()
    const put = disk.put
    disk.put = async () => {
      throw new Error('bucket down')
    }
    try {
      ;(await restore(client, token, a.company.id, backup)).assertStatus(503)
    } finally {
      disk.put = put
    }
    assert.deepEqual(await snapshot(), before)
    assert.isFalse(await stagingExists())
  })

  test('las copias previas de una empresa no se ven desde otra', async ({ client, assert }) => {
    const { a, b } = await seed()
    const token = await login(client)
    const backup = await download(client, token, base(a.company.id))
    const res = await restore(client, token, a.company.id, backup)
    const name = res.body().data.safetyCopy
    const url = `${base(b.company.id)}/safety-copies`
    assert.lengthOf((await client.get(url).bearerToken(token)).body().data, 0)
    ;(await client.get(`${url}/${name}`).bearerToken(token)).assertStatus(404)
    ;(await client.get(`${url}/..%2F..%2Fsecret.gz`).bearerToken(token)).assertStatus(404)
  })
})
